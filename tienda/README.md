# Tienda de Videos (React + Express + Postgres + Mercado Pago)
1. `docker compose up -d`  (crea la base con server/schema.sql), requiere docker desktop
2. `cd server && cp .env.example .env` y completá los valores (JWT_SECRET largo y aleatorio, tokens de Mercado Pago, ADMIN_EMAIL/ADMIN_PASSWORD). `npm i && npm start`
3. `cd client && npm i && npm run dev` -> http://localhost:5173
4. Webhook: Mercado Pago necesita una URL pública HTTPS (ej. ngrok) en PUBLIC_API_URL; configurá el secreto del webhook en MP_WEBHOOK_SECRET.
En producción: HTTPS obligatorio, NODE_ENV=production, y reverse proxy (nginx) delante.