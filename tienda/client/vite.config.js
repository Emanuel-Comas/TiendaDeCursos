import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// El proxy hace que el navegador hable con un solo origen (cookies SameSite=strict funcionan)
export default defineConfig({ plugins: [react()], server: { proxy: { '/api': 'http://localhost:4000' } } });
