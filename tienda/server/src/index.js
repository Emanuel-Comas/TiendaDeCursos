import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { q } from './db.js';
import { csrf } from './security.js';
import authRoutes from './routes/auth.js';
import storeRoutes from './routes/store.js';
import adminRoutes from './routes/admin.js';
import { checkout, webhook } from './routes/pay.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET debe tener 32+ caracteres');
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());                                              // cabeceras de seguridad
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true })); // solo nuestro frontend
app.use(rateLimit({ windowMs: 60_000, max: 300 }));            // límite general
app.use(express.json({ limit: '50kb' }));
app.use(cookieParser());
app.use('/api/webhooks', webhook);                              // sin CSRF: lo llama Mercado Pago (se valida su firma)
app.use(csrf);
app.use('/api/auth', authRoutes);
app.use('/api', storeRoutes);
app.use('/api/checkout', checkout);
app.use('/api/admin', adminRoutes);
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Error interno' }); }); // sin detalles al cliente

// Crea el admin inicial desde variables de entorno (si no existe)
const { ADMIN_EMAIL: e, ADMIN_PASSWORD: p } = process.env;
if (e && p) await q("INSERT INTO users(email,password_hash,role) VALUES($1,$2,'admin') ON CONFLICT DO NOTHING", [e.toLowerCase(), await bcrypt.hash(p, 12)]);
app.listen(process.env.PORT || 4000, () => console.log('API lista'));
