
import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api';
import { useCart } from './CartContext';

const Ctx = createContext(null);

export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const { switchUser, clear } = useCart();

  // Recuperar sesión al abrir la aplicación.
  useEffect(() => {
    let active = true;

    api('/auth/me')
      .then(u => {
        if (!active) return;
        switchUser(u?.id ?? null);
        setUser(u);
      })
      .catch(() => {
        if (!active) return;
        switchUser(null);
        setUser(null);
      });

    return () => {
      active = false;
    };
  }, []);

  // Iniciar sesión o registrarse.
  const login = async (mode, email, password) => {
    const u = await api('/auth/' + mode, {
      method: 'POST',
      body: { email, password }
    });

    switchUser(u.id);
    setUser(u);

    return u;
  };

  // Cerrar sesión.
  const logout = async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      clear();
      switchUser(null);
      setUser(null);
    }
  };

  return (
    <Ctx.Provider value={{ user, login, logout }}>
      {children}
    </Ctx.Provider>
  );
}
