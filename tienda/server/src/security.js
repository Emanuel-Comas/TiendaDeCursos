
import jwt from 'jsonwebtoken';
import { q } from './db.js';

const prod = process.env.NODE_ENV === 'production';

// Configuración de seguridad de la cookie de sesión (JWT).
export const cookieOpts = {
  httpOnly: true,             // JavaScript no puede acceder al token.
  secure: prod,               // Solo HTTPS en producción.
  sameSite: 'strict',         // Protección adicional contra CSRF.
  maxAge: 2 * 3600 * 1000,   // La sesión dura 2 horas.
  path: '/'                   // Cookie disponible en todo el sitio.
};

// Cuando expiran las 2 horas, se requiere relogueo.
export const signToken = (u) =>
  jwt.sign(
    { id: u.id },
    process.env.JWT_SECRET,
    {
      expiresIn: '2h',
      algorithm: 'HS256'
    }
  );

// Verificar autenticación.

export function auth(required = true) {
  return async (req, res, next) => {
    try {
      const token = req.cookies?.token;

      if (!token) {
        if (required) {
          return res.status(401).json({
            error: 'No autenticado'
          });
        }

        req.user = null;
        return next();
      }

      const payload = jwt.verify(
        token,
        process.env.JWT_SECRET,
        { algorithms: ['HS256'] }
      );

      // Consultar siempre el usuario actual en PostgreSQL.
      const { rows } = await q(
        'SELECT id, email, role FROM users WHERE id=$1',
        [payload.id]
      );

      if (!rows.length) {
        if (required) {
          return res.status(401).json({
            error: 'Usuario inexistente'
          });
        }

        req.user = null;
        return next();
      }

      req.user = rows[0];

      return next();

    } catch (error) {
      if (error.name === 'JsonWebTokenError' ||
        error.name === 'TokenExpiredError' ||
        error.name === 'NotBeforeError') {
        if (required) {
          return res.status(401).json({
            error: 'Sesión inválida o expirada'
          });
        }

        req.user = null;
        return next();
      }

      return next(error);
    }
  };
}


// Verificar permisos de administrador directamente en PostgreSQL.
export function adminOnly(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      error: 'No autenticado'
    });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      error: 'No tenés permisos de administrador'
    });
  }

  next();
}

// Protección CSRF adicional.
export const csrf = (req, res, next) =>
  ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ||
    req.get('x-requested-with') === 'fetch'
    ? next()
    : res.status(403).json({
      error: 'CSRF'
    });
