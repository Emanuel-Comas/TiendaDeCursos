
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { q } from '../db.js';
import { signToken, cookieOpts, auth } from '../security.js';

const r = Router();

// Captura errores de funciones async y los envía a Express.
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Demasiados intentos, esperá unos minutos' }
});

const creds = z.object({
  email: z.string().email().max(254).toLowerCase(),
  password: z.string().min(10).max(128)
});

const DUMMY = bcrypt.hashSync('dummy-password', 12);

// REGISTRO
r.post('/register', limiter, asyncHandler(async (req, res) => {
  const p = creds.safeParse(req.body);

  if (!p.success) {
    return res.status(400).json({
      error: 'Email válido y contraseña de 10+ caracteres'
    });
  }

  const hash = await bcrypt.hash(p.data.password, 12);

  try {
    const { rows } = await q(
      'INSERT INTO users(email,password_hash) VALUES($1,$2) RETURNING id,email,role',
      [p.data.email, hash]
    );

    return res.cookie('token', signToken(rows[0]), cookieOpts)
      .json(rows[0]);

  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ error: 'No se pudo registrar' });
    }
    throw err;
  }
}));

// LOGIN
r.post('/login', limiter, asyncHandler(async (req, res) => {
  const p = creds.safeParse(req.body);

  if (!p.success) {
    return res.status(400).json({ error: 'Datos inválidos' });
  }

  const { rows } = await q(
    'SELECT * FROM users WHERE email=$1',
    [p.data.email]
  );

  const ok = await bcrypt.compare(
    p.data.password,
    rows[0]?.password_hash ?? DUMMY
  );

  if (!rows[0] || !ok) {
    return res.status(401).json({
      error: 'Credenciales incorrectas'
    });
  }

  const u = {
    id: rows[0].id,
    email: rows[0].email,
    role: rows[0].role
  };

  return res.cookie('token', signToken(u), cookieOpts).json(u);
}));

// LOGOUT
r.post('/logout', (req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/'
  });

  return res.json({ ok: true });
});

// CONSULTAR SESIÓN
r.get('/me', auth(false), asyncHandler(async (req, res) => {
  if (!req.user) {
    return res.json(null);
  }

  const { rows } = await q(
    'SELECT id,email,role FROM users WHERE id=$1',
    [req.user.id]
  );

  return res.json(rows[0] ?? null);
}));

export default r;
