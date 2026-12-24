import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Link-preview tags need full addresses (https://.../og.jpg), so index.html says %SITE_URL%
 * and this fills it in from VITE_SITE_URL, e.g. https://firetech-play.duckdns.org.
 * Without it (local dev) the addresses stay relative, which is fine on localhost.
 */
function siteUrl(url) {
  const base = (url || '').replace(/\/+$/, '');
  return { name: 'firetech-site-url', transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', base) };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), siteUrl(loadEnv(mode, process.cwd(), 'VITE_').VITE_SITE_URL)],
  server: { port: 5173, strictPort: true },
}));
