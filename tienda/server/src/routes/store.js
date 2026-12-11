
import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { q } from '../db.js';
import { auth } from '../security.js';

const r = Router();

export const VIDEO_DIR = path.resolve('storage/videos');

// Manejo de errores async para Express 4.
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// Comprobar si el usuario puede acceder al video.
async function canAccessVideo(user, videoId) {
  if (user.role === 'admin') return true;

  const own = await q(
    `SELECT 1 FROM entitlements
     WHERE user_id=$1 AND video_id=$2`,
    [user.id, videoId]
  );

  return own.rowCount > 0;
}

// Obtener un video de forma segura.
async function getVideo(videoId) {
  const { rows } = await q(
    'SELECT file_name,mime FROM videos WHERE id=$1',
    [videoId]
  );

  if (!rows[0]) return null;

  // Evitar rutas manipuladas.
  const filename = path.basename(rows[0].file_name);
  const file = path.resolve(VIDEO_DIR, filename);

  if (path.dirname(file) !== VIDEO_DIR) {
    return null;
  }

  try {
    const stat = await fs.promises.stat(file);

    if (!stat.isFile()) return null;

    return {
      file,
      stat,
      mime: rows[0].mime
    };
  } catch {
    return null;
  }
}

// ==================================================
// CATÁLOGO
// ==================================================

r.get('/catalog', auth(false), asyncHandler(async (req, res) => {
  const uid = req.user?.id ?? 0;
  const isAdmin = req.user?.role === 'admin';

  const videos = (await q(
    `SELECT
       v.id,
       v.title,
       v.description,
       v.price_cents,
       (
         $2::boolean OR
         EXISTS(
           SELECT 1 FROM entitlements e
           WHERE e.user_id=$1 AND e.video_id=v.id
         )
       ) AS unlocked
     FROM videos v
     ORDER BY v.id DESC`,
    [uid, isAdmin]
  )).rows;

  const packs = (await q(
    `SELECT
       p.id,
       p.name,
       p.description,
       p.price_cents,
       COALESCE(
         json_agg(
           json_build_object('id',v.id,'title',v.title)
         ) FILTER (WHERE v.id IS NOT NULL),
         '[]'
       ) AS videos,
       (
         $2::boolean OR
         NOT EXISTS(
           SELECT 1
           FROM pack_videos pv
           WHERE pv.pack_id=p.id
             AND NOT EXISTS(
               SELECT 1
               FROM entitlements e
               WHERE e.user_id=$1
                 AND e.video_id=pv.video_id
             )
         )
       ) AS unlocked
     FROM packs p
     LEFT JOIN pack_videos pv ON pv.pack_id=p.id
     LEFT JOIN videos v ON v.id=pv.video_id
     GROUP BY p.id
     ORDER BY p.id DESC`,
    [uid, isAdmin]
  )).rows;

  res.set('Cache-Control', 'private, no-store');
  res.json({ videos, packs });
}));

// ==================================================
// STREAMING PROTEGIDO
// ==================================================

r.get('/videos/:id/stream', auth(), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.sendStatus(400);
  }

  // Verificar autorización antes de acceder al archivo.
  if (!await canAccessVideo(req.user, id)) {
    return res.status(403).json({
      error: 'Video bloqueado'
    });
  }

  const video = await getVideo(id);

  if (!video) return res.sendStatus(404);

  const { file, stat, mime } = video;
  const size = stat.size;

  res.set({
    'Content-Type': mime,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, no-store',
    'Content-Disposition': 'inline',
    'X-Content-Type-Options': 'nosniff'
  });

  // Sin rango: enviar el archivo completo.
  if (!req.headers.range) {
    res.set('Content-Length', size);

    const stream = fs.createReadStream(file);

    stream.on('error', () => {
      if (!res.headersSent) {
        res.sendStatus(404);
      } else {
        res.destroy();
      }
    });

    return stream.pipe(res);
  }

  // Admitir solamente un rango de bytes.
  const match = /^bytes=(\d+)-(\d*)$/.exec(
    req.headers.range
  );

  if (!match || size === 0) {
    return res.status(416)
      .set('Content-Range', `bytes */${size}`)
      .end();
  }

  const start = Number(match[1]);
  const requestedEnd = match[2]
    ? Number(match[2])
    : size - 1;

  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(requestedEnd) ||
    start >= size ||
    start > requestedEnd
  ) {
    return res.status(416)
      .set('Content-Range', `bytes */${size}`)
      .end();
  }

  const end = Math.min(requestedEnd, size - 1);

  res.status(206).set({
    'Content-Range': `bytes ${start}-${end}/${size}`,
    'Content-Length': end - start + 1
  });

  const stream = fs.createReadStream(file, {
    start,
    end
  });

  stream.on('error', () => {
    if (!res.headersSent) {
      res.sendStatus(404);
    } else {
      res.destroy();
    }
  });

  return stream.pipe(res);
}));

// ==================================================
// DESCARGA PROTEGIDA
// ==================================================

r.get('/videos/:id/download', auth(), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.sendStatus(400);
  }

  if (!await canAccessVideo(req.user, id)) {
    return res.status(403).json({
      error: 'Video bloqueado'
    });
  }

  const video = await getVideo(id);

  if (!video) return res.sendStatus(404);

  const ext = video.mime === 'video/webm'
    ? '.webm'
    : '.mp4';

  res.set({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff'
  });

  return res.download(
    video.file,
    `video-${id}${ext}`,
    (err) => {
      if (err) {
        if (res.headersSent) {
          res.destroy();
        } else {
          console.error('Error descargando video:', err);
          res.sendStatus(500);
        }
      }
    }
  );
}));

export default r;
