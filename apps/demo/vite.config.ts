import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { PreviewServer, ViteDevServer } from 'vite';

function installCollectors(server: PreviewServer | ViteDevServer) {
  server.middlewares.use((request, response, next) => {
    if (request.method !== 'POST' || !['/api/collecte/a', '/api/collecte/b'].includes(request.url ?? '')) return next();
    request.resume();
    response.writeHead(request.headers['x-demo-failure'] === '1' ? 503 : 204).end();
  });
}

export default defineConfig(({ command, isPreview }) => ({
  base: './',
  plugins: [react(), { name: 'collecte-demo', configureServer: installCollectors, configurePreviewServer: installCollectors }],
  build: { license: { fileName: 'licenses.md' } },
  resolve: {
    // La compilation de production utilise les exports du paquet compilé.
    tsconfigPaths: command === 'serve' && !isPreview,
  },
}));
