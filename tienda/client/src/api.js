// Único lugar que habla con el servidor. credentials:'include' envía la cookie httpOnly.
export async function api(path, { method = 'GET', body, form } = {}) {
  const res = await fetch('/api' + path, {
    method, credentials: 'include',
    headers: { 'X-Requested-With': 'fetch', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: form ?? (body ? JSON.stringify(body) : undefined),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Error');
  return data;
}
export const money = (c) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(c / 100);
