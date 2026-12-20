import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Vercel sets VERCEL_ENV to production / preview; the site shows a "Test site" label on previews
  define: { __APP_ENV__: JSON.stringify(process.env.VERCEL_ENV || 'local') },
  build: { chunkSizeWarningLimit: 900 },
});
