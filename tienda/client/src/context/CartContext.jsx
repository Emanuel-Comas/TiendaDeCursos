
import { createContext, useContext, useEffect, useState } from 'react';

const Ctx = createContext(null);

export const useCart = () => useContext(Ctx);

const KEY = 'cart-v1';

function readCart(userId) {
  if (!userId) return [];

  try {
    const saved = JSON.parse(
      localStorage.getItem(`${KEY}-${userId}`)
    );

    return Array.isArray(saved)
      ? saved.filter(
        i =>
          ['video', 'pack'].includes(i?.type) &&
          Number.isSafeInteger(i?.id) &&
          i.id > 0
      )
      : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [userId, setUserId] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [items, setItems] = useState([]);

  const switchUser = (id, admin = false) => {
    const nextId = id ? String(id) : null;

    setUserId(nextId);
    setIsAdmin(admin);
    setItems(admin ? [] : readCart(nextId));
  };

  // Guardar el carrito del usuario actual.
  useEffect(() => {
    if (!userId || isAdmin) return;

    localStorage.setItem(
      `${KEY}-${userId}`,
      JSON.stringify(items)
    );
  }, [items, userId, isAdmin]);

  const has = (type, id) =>
    !isAdmin &&
    items.some(i => i.type === type && i.id === id);

  const add = (type, id) => {
    if (!userId || isAdmin) return;
    if (!['video', 'pack'].includes(type)) return;
    if (!Number.isSafeInteger(id) || id <= 0) return;

    setItems(cur =>
      cur.some(i => i.type === type && i.id === id)
        ? cur
        : [...cur, { type, id }]
    );
  };

  const remove = (type, id) => {
    setItems(cur =>
      cur.filter(i => !(i.type === type && i.id === id))
    );
  };

  // Vaciar el carrito sin eliminar los datos de otros usuarios.
  const clear = () => setItems([]);

  return (
    <Ctx.Provider
      value={{
        items: isAdmin ? [] : items,
        has,
        add,
        remove,
        clear,
        switchUser,
        userId
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
