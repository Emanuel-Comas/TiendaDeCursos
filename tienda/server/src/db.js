
import pg from 'pg';

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
    throw new Error('Falta configurar DATABASE_URL');
}

export const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,

    // En producción, utilizar conexión TLS cuando
    // el proveedor de PostgreSQL lo requiera.
    ...(process.env.NODE_ENV === 'production' && {
        ssl: process.env.DB_SSL === 'true'
            ? { rejectUnauthorized: true }
            : undefined
    })
});

// Registrar errores de conexiones inactivas.
pool.on('error', (err) => {
    console.error('Error inesperado en PostgreSQL:', err.message);
});

// Consultas parametrizadas.
export const q = (text, params = []) =>
    pool.query(text, params);

// Cerrar conexiones correctamente.
export async function closeDB() {
    await pool.end();
}
