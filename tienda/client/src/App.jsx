
import { Routes, Route, Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { useCart } from './context/CartContext';

import Home from './pages/Home';
import Catalog from './pages/Catalog';
import Cart from './pages/Cart';
import Login from './pages/Login';
import Watch from './pages/Watch';
import Admin from './pages/Admin';

export default function App() {
  const { user, logout } = useAuth();
  const { items } = useCart();
  const navigate = useNavigate();

  if (user === undefined) return <p>Cargando…</p>;

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <>
      <nav>
        {user ? (
          <>
            <Link to="/">Catálogo</Link>
            <Link to="/carrito">
              Carrito ({user.role === 'admin' ? 0 : items.length})
            </Link>

            {user.role === 'admin' && (
              <Link to="/admin">Admin</Link>
            )}

            <span style={{ marginLeft: 'auto' }}>
              {user.email}
              {' '}
              <button
                className="sec"
                onClick={handleLogout}
              >
                Salir
              </button>
            </span>
          </>
        ) : (
          <>
            {window.location.pathname !== '/' && (
              <Link to="/">Inicio</Link>
            )}

            <Link to="/login" style={{ marginLeft: 'auto' }}>
              Ingresar
            </Link>
          </>
        )}
      </nav>

      <main>
        <Routes>
          <Route
            path="/"
            element={user ? <Catalog /> : <Home />}
          />

          <Route
            path="/login"
            element={user ? <Navigate to="/" /> : <Login />}
          />

          <Route
            path="/carrito"
            element={user ? <Cart /> : <Navigate to="/login" />}
          />

          <Route
            path="/ver/:id"
            element={user ? <Watch /> : <Navigate to="/login" />}
          />

          <Route
            path="/pago/ok"
            element={
              user
                ? <p>¡Gracias! Si el pago fue aprobado, tus videos se desbloquean en unos segundos. <Link to="/">Volver al catálogo</Link></p>
                : <Navigate to="/login" />
            }
          />

          <Route
            path="/admin"
            element={
              user?.role === 'admin'
                ? <Admin />
                : <Navigate to="/" />
            }
          />
        </Routes>
      </main>
    </>
  );
}
