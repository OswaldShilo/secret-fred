// @ts-check
import { defineConfig } from 'astro/config';

/**
 * /join/<CODE> is one static shell (src/pages/join/[code].astro builds /join/_/).
 * In production Nginx's try_files serves it for every code; this does the same for `astro dev`.
 */
function joinShell() {
  return {
    name: 'sf-join-shell',
    /** @param {import('vite').ViteDevServer} server */
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url && /^\/join\/(?!_(?:\/|$))[^/?]+\/?(?:\?.*)?$/.test(req.url)) req.url = '/join/_/';
        next();
      });
    },
  };
}

export default defineConfig({
  output: 'static',
  // CSS is inlined: one less render-blocking request on the first visit (CSP allows inline styles).
  build: { format: 'directory', inlineStylesheets: 'always' },
  // .env lives at the repo root (see .env.example)
  vite: { plugins: [joinShell()], envDir: '..' },
  devToolbar: { enabled: false },
});
