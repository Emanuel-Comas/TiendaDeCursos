import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { MercadoPagoConfig, Preference, Payment } from 'mercadopago';
import { q, pool } from '../db.js';
import { auth } from '../security.js';
const mp = new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN });
export const checkout = Router();
export const webhook = Router();

const body = z.object({ items: z.array(z.object({ type: z.enum(['video', 'pack']), id: z.number().int() })).min(1).max(30) });

// El cliente manda SOLO ids. Los precios se leen de la base: el navegador no puede cambiarlos.
checkout.post('/', auth(), async (req, res) => {
  const p = body.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Carrito inválido' });
  const uid = req.user.id, lines = [];
  for (const it of [...new Map(p.data.items.map(i => [i.type + i.id, i])).values()]) { // sin duplicados
    if (it.type === 'video') {
      const v = (await q('SELECT id,title,price_cents FROM videos WHERE id=$1', [it.id])).rows[0];
      const own = await q('SELECT 1 FROM entitlements WHERE user_id=$1 AND video_id=$2', [uid, it.id]);
      if (v && !own.rowCount) lines.push({ video_id: v.id, pack_id: null, title: v.title, price: v.price_cents });
    } else {
      const k = (await q('SELECT id,name,price_cents FROM packs WHERE id=$1', [it.id])).rows[0];
      if (k) lines.push({ video_id: null, pack_id: k.id, title: 'Pack: ' + k.name, price: k.price_cents });
    }
  }
  if (!lines.length) return res.status(400).json({ error: 'Nada para comprar (¿ya lo tenés?)' });
  const total = lines.reduce((s, l) => s + l.price, 0);
  const c = await pool.connect(); let orderId;
  try {
    await c.query('BEGIN');
    orderId = (await c.query('INSERT INTO orders(user_id,total_cents) VALUES($1,$2) RETURNING id', [uid, total])).rows[0].id;
    for (const l of lines) await c.query('INSERT INTO order_items(order_id,video_id,pack_id,price_cents) VALUES($1,$2,$3,$4)', [orderId, l.video_id, l.pack_id, l.price]);
    await c.query('COMMIT');
  } catch { await c.query('ROLLBACK'); return res.status(500).json({ error: 'Error creando la orden' }); } finally { c.release(); }

  try {
    const pref = await new Preference(mp).create({
      body: {
        items: lines.map((l, i) => ({
          id: String(i),
          title: l.title,
          quantity: 1,
          currency_id: 'ARS',
          unit_price: l.price / 100
        })),
        external_reference: String(orderId),
        back_urls: {
          success: `${process.env.CLIENT_URL}/pago/ok`,
          failure: `${process.env.CLIENT_URL}/carrito`,
          pending: `${process.env.CLIENT_URL}/pago/ok`
        },
        auto_return: 'approved',
        notification_url: `${process.env.PUBLIC_API_URL}/api/webhooks/mercadopago`,
      }
    });

    return res.json({ url: pref.init_point });

  } catch (error) {
    console.error('ERROR MERCADO PAGO:', error);

    return res.status(503).json({
      error: 'No se pudo conectar con Mercado Pago. La orden quedó pendiente.',
      orderId
    });
  }

});

// Webhook: Mercado Pago avisa acá. NO se confía en el aviso: se valida la firma y se consulta el pago a la API oficial.
webhook.post('/mercadopago', async (req, res) => {
  try {
    const sig = Object.fromEntries((req.get('x-signature') || '').split(',').map(s => s.trim().split('=')));
    const dataId = String(req.query['data.id'] ?? req.body?.data?.id ?? '').toLowerCase();
    const manifest = `id:${dataId};request-id:${req.get('x-request-id')};ts:${sig.ts};`;
    const mine = crypto.createHmac('sha256', process.env.MP_WEBHOOK_SECRET).update(manifest).digest('hex');
    const a = Buffer.from(mine), b = Buffer.from(sig.v1 || '');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.sendStatus(401);
    if ((req.query.type ?? req.body?.type) !== 'payment') return res.sendStatus(200);
    const pay = await new Payment(mp).get({ id: dataId });
    const orderId = Number(pay.external_reference);
    const order = (await q('SELECT * FROM orders WHERE id=$1', [orderId])).rows[0];
    if (!order) return res.sendStatus(200);
    if (pay.status !== 'approved') return res.sendStatus(200);
    // El monto pagado debe coincidir con el de nuestra orden
    if (Math.round(pay.transaction_amount * 100) !== order.total_cents) { console.error('Monto no coincide, orden', orderId); return res.sendStatus(200); }
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      // Idempotente: solo pasa de pending a paid una vez, aunque MP reintente el aviso
      const upd = await c.query("UPDATE orders SET status='paid', mp_payment_id=$2 WHERE id=$1 AND status='pending' RETURNING user_id", [orderId, String(pay.id)]);
      if (upd.rowCount) {
        await c.query(`INSERT INTO entitlements(user_id,video_id,order_id)
          SELECT $2, COALESCE(oi.video_id, pv.video_id), $1 FROM order_items oi
          LEFT JOIN pack_videos pv ON pv.pack_id = oi.pack_id WHERE oi.order_id=$1
          ON CONFLICT DO NOTHING`, [orderId, upd.rows[0].user_id]);
      }
      await c.query('COMMIT');
    } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
    res.sendStatus(200);
  } catch (e) { console.error(e); res.sendStatus(500); } // 500 => MP reintenta
});
