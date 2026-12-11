
import { Router } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { q, pool } from '../db.js';
import { auth, adminOnly } from '../security.js';
import { VIDEO_DIR } from './store.js';

fs.mkdirSync(VIDEO_DIR, { recursive: true });

const EXT = {
  'video/mp4': '.mp4',
  'video/webm': '.webm'
};

const r = Router();

r.use(auth(), adminOnly);

// Captura errores async para Express 4.
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const upload = multer({
  storage: multer.diskStorage({
    destination: VIDEO_DIR,
    filename: (req, f, cb) =>
      cb(null, crypto.randomBytes(24).toString('hex') + EXT[f.mimetype])
  }),
  limits: { fileSize: 2 * 1024 ** 3, files: 1 },
  fileFilter: (req, f, cb) =>
    cb(null, !!EXT[f.mimetype])
});

const price = z.coerce.number().int().min(0).max(100_000_000);

const vSchema = z.object({
  title: z.string().trim().min(1).max(150),
  description: z.string().max(2000).default(''),
  price_cents: price
});

const vUpdateSchema = z.object({
  title: z.string().trim().min(1).max(150).optional(),
  description: z.string().max(2000).optional(),
  price_cents: price.optional()
});

const pSchema = z.object({
  name: z.string().trim().min(1).max(150),
  description: z.string().max(2000).default(''),
  price_cents: price,
  video_ids: z.array(z.number().int().positive()).min(1).max(100)
});

const pUpdateSchema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  description: z.string().max(2000).optional(),
  price_cents: price.optional(),
  video_ids: z.array(z.number().int().positive()).min(1).max(100).optional()
});

async function removeFile(filename) {
  if (!filename) return;

  try {
    await fs.promises.unlink(
      path.join(VIDEO_DIR, path.basename(filename))
    );
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
}

function validVideo(file) {
  const head = Buffer.alloc(12);
  let fd;

  try {
    fd = fs.openSync(file.path, 'r');

    const bytes = fs.readSync(fd, head, 0, 12, 0);

    if (bytes < 8) return false;

    const isMp4 =
      head.subarray(4, 8).toString() === 'ftyp';

    const isWebm =
      head.readUInt32BE(0) === 0x1a45dfa3;

    return (
      (file.mimetype === 'video/mp4' && isMp4) ||
      (file.mimetype === 'video/webm' && isWebm)
    );

  } catch {
    return false;

  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

// ==================================================
// VIDEOS
// ==================================================

// SUBIR VIDEO
r.post('/videos', upload.single('file'), asyncHandler(async (req, res) => {
  const p = vSchema.safeParse(req.body);

  if (!req.file || !p.success) {
    if (req.file) await removeFile(req.file.filename);
    return res.status(400).json({
      error: 'Datos o archivo (mp4/webm) inválidos'
    });
  }

  if (!validVideo(req.file)) {
    await removeFile(req.file.filename);
    return res.status(400).json({
      error: 'El archivo no es un video válido'
    });
  }

  try {
    const { rows } = await q(
      `INSERT INTO videos(title,description,price_cents,file_name,mime)
       VALUES($1,$2,$3,$4,$5)
       RETURNING id,title,description,price_cents`,
      [
        p.data.title,
        p.data.description,
        p.data.price_cents,
        req.file.filename,
        req.file.mimetype
      ]
    );

    return res.status(201).json(rows[0]);
  } catch (e) {
    await removeFile(req.file.filename);
    throw e;
  }
}));

// EDITAR VIDEO Y/O REEMPLAZAR ARCHIVO
r.patch('/videos/:id', upload.single('file'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    if (req.file) await removeFile(req.file.filename);
    return res.status(400).json({ error: 'ID inválido' });
  }

  const p = vUpdateSchema.safeParse(req.body);

  if (!p.success || (!req.file && Object.keys(p.data || {}).length === 0)) {
    if (req.file) await removeFile(req.file.filename);
    return res.status(400).json({ error: 'Datos inválidos o vacíos' });
  }

  try {
    const current = (await q(
      'SELECT * FROM videos WHERE id=$1',
      [id]
    )).rows[0];

    if (!current) {
      return res.status(404).json({ error: 'Video no encontrado' });
    }

    if (req.file && !validVideo(req.file)) {
      await removeFile(req.file.filename);
      return res.status(400).json({ error: 'Archivo de video inválido' });
    }

    const filename = req.file?.filename ?? current.file_name;
    const mime = req.file?.mimetype ?? current.mime;

    const { rows } = await q(
      `UPDATE videos
       SET title=$1, description=$2, price_cents=$3,
           file_name=$4, mime=$5
       WHERE id=$6
       RETURNING id,title,description,price_cents`,
      [
        p.data.title ?? current.title,
        p.data.description ?? current.description,
        p.data.price_cents ?? current.price_cents,
        filename,
        mime,
        id
      ]
    );

    // Solo se elimina el archivo anterior después de actualizar la BD.
    if (req.file) {
      try {
        await removeFile(current.file_name);
      } catch (e) {
        console.error('No se pudo eliminar el archivo anterior:', e);
      }
    }

    return res.json(rows[0]);

  } catch (e) {
    if (req.file) await removeFile(req.file.filename);
    throw e;
  }
}));

// ELIMINAR VIDEO DE FORMA SEGURA
r.delete('/videos/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'ID inválido' });
  }

  const c = await pool.connect();

  try {
    await c.query('BEGIN');

    const video = (await c.query(
      'SELECT file_name FROM videos WHERE id=$1 FOR UPDATE',
      [id]
    )).rows[0];

    if (!video) {
      await c.query('ROLLBACK');
      return res.status(404).json({ error: 'Video no encontrado' });
    }

    const refs = await c.query(
      `SELECT
        EXISTS(SELECT 1 FROM entitlements WHERE video_id=$1) AS purchased,
        EXISTS(SELECT 1 FROM order_items WHERE video_id=$1) AS ordered,
        EXISTS(SELECT 1 FROM pack_videos WHERE video_id=$1) AS in_pack`,
      [id]
    );

    const { purchased, ordered, in_pack } = refs.rows[0];

    if (purchased || ordered || in_pack) {
      await c.query('ROLLBACK');
      return res.status(409).json({
        error: 'No se puede eliminar: el video tiene compras, órdenes o pertenece a un pack.'
      });
    }

    await c.query('DELETE FROM videos WHERE id=$1', [id]);
    await c.query('COMMIT');

    try {
      await removeFile(video.file_name);
    } catch (e) {
      console.error('No se pudo eliminar el archivo:', e);
    }

    return res.json({ ok: true });

  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}));

// ==================================================
// PACKS
// ==================================================

// CREAR PACK
r.post('/packs', asyncHandler(async (req, res) => {
  const p = pSchema.safeParse(req.body);

  if (!p.success) {
    return res.status(400).json({ error: 'Datos inválidos' });
  }

  const ids = [...new Set(p.data.video_ids)];
  const c = await pool.connect();

  try {
    await c.query('BEGIN');

    // Comprobar y bloquear los videos seleccionados.
    const existing = await c.query(
      `SELECT id
       FROM videos
       WHERE id = ANY($1::int[])
       ORDER BY id
       FOR UPDATE`,
      [ids]
    );

    if (existing.rowCount !== ids.length) {
      await c.query('ROLLBACK');

      return res.status(400).json({
        error: 'Uno o más videos no existen'
      });
    }

    const { rows } = await c.query(
      `INSERT INTO packs(name, description, price_cents)
       VALUES($1, $2, $3)
       RETURNING id`,
      [
        p.data.name,
        p.data.description,
        p.data.price_cents
      ]
    );

    for (const videoId of ids) {
      await c.query(
        `INSERT INTO pack_videos(pack_id, video_id)
         VALUES($1, $2)`,
        [rows[0].id, videoId]
      );
    }

    await c.query('COMMIT');

    return res.status(201).json(rows[0]);

  } catch (e) {
    await c.query('ROLLBACK');
    throw e;

  } finally {
    c.release();
  }
}));

// CONSULTAR PACK Y SUS VIDEOS
r.get('/packs/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'ID inválido' });
  }

  const pack = (await q(
    'SELECT * FROM packs WHERE id=$1',
    [id]
  )).rows[0];

  if (!pack) {
    return res.status(404).json({ error: 'Pack no encontrado' });
  }

  const videos = await q(
    'SELECT video_id FROM pack_videos WHERE pack_id=$1 ORDER BY video_id',
    [id]
  );

  return res.json({
    ...pack,
    video_ids: videos.rows.map(v => v.video_id)
  });
}));

// EDITAR PACK
r.patch('/packs/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const p = pUpdateSchema.safeParse(req.body);

  if (
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    !p.success ||
    Object.keys(p.data || {}).length === 0
  ) {
    return res.status(400).json({ error: 'Datos inválidos' });
  }

  const ids = p.data.video_ids !== undefined
    ? [...new Set(p.data.video_ids)]
    : null;

  const c = await pool.connect();

  try {
    await c.query('BEGIN');

    // Bloquear el pack durante toda la modificación.
    const current = (await c.query(
      'SELECT * FROM packs WHERE id=$1 FOR UPDATE',
      [id]
    )).rows[0];

    if (!current) {
      await c.query('ROLLBACK');
      return res.status(404).json({
        error: 'Pack no encontrado'
      });
    }

    if (ids !== null) {
      // Comprobar que no existan órdenes pendientes.
      const pending = await c.query(
        `SELECT EXISTS(
          SELECT 1
          FROM order_items oi
          JOIN orders o ON o.id = oi.order_id
          WHERE oi.pack_id = $1
            AND o.status = 'pending'
        ) AS has_pending`,
        [id]
      );

      if (pending.rows[0].has_pending) {
        await c.query('ROLLBACK');

        return res.status(409).json({
          error: 'No se puede cambiar el contenido: hay órdenes pendientes de este pack.'
        });
      }

      // Bloquear los videos para evitar que sean eliminados
      // mientras se modifica la relación con el pack.
      const existing = await c.query(
        `SELECT id
         FROM videos
         WHERE id = ANY($1::int[])
         ORDER BY id
         FOR UPDATE`,
        [ids]
      );

      if (existing.rowCount !== ids.length) {
        await c.query('ROLLBACK');

        return res.status(400).json({
          error: 'Uno o más videos no existen'
        });
      }
    }

    const { rows } = await c.query(
      `UPDATE packs
       SET name=$1, description=$2, price_cents=$3
       WHERE id=$4
       RETURNING id,name,description,price_cents`,
      [
        p.data.name ?? current.name,
        p.data.description ?? current.description,
        p.data.price_cents ?? current.price_cents,
        id
      ]
    );

    if (ids !== null) {
      await c.query(
        'DELETE FROM pack_videos WHERE pack_id=$1',
        [id]
      );

      for (const videoId of ids) {
        await c.query(
          `INSERT INTO pack_videos(pack_id,video_id)
           VALUES($1,$2)`,
          [id, videoId]
        );
      }
    }

    await c.query('COMMIT');

    return res.json(rows[0]);

  } catch (e) {
    await c.query('ROLLBACK');
    throw e;

  } finally {
    c.release();
  }
}));

// ELIMINAR PACK SIN PERDER ÓRDENES HISTÓRICAS
r.delete('/packs/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'ID inválido' });
  }
  const c = await pool.connect();

  try {
    await c.query('BEGIN');

    const pack = (await c.query(
      'SELECT id FROM packs WHERE id=$1 FOR UPDATE',
      [id]
    )).rows[0];

    if (!pack) {
      await c.query('ROLLBACK');
      return res.status(404).json({ error: 'Pack no encontrado' });
    }

    const refs = await c.query(
      `SELECT
    EXISTS(
      SELECT 1 FROM entitlements
      WHERE video_id=$1
    ) AS purchased,

    EXISTS(
      SELECT 1 FROM order_items
      WHERE video_id=$1
    ) AS ordered,

    EXISTS(
      SELECT 1 FROM pack_videos
      WHERE video_id=$1
    ) AS in_pack`,
      [id]
    );

    const { purchased, ordered, in_pack } = refs.rows[0];

    if (purchased || ordered || in_pack) {
      await c.query('ROLLBACK');

      return res.status(409).json({
        error: 'No se puede eliminar: el video tiene compras, órdenes o pertenece a un pack.'
      });
    }

    if (refs.rows[0].ordered) {
      await c.query('ROLLBACK');
      return res.status(409).json({
        error: 'No se puede eliminar: el pack tiene órdenes históricas.'
      });
    }

    await c.query('DELETE FROM pack_videos WHERE pack_id=$1', [id]);
    await c.query('DELETE FROM packs WHERE id=$1', [id]);

    await c.query('COMMIT');
    return res.json({ ok: true });

  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}));

export default r;
