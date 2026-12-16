import { installSessions } from './session-server.ts';
import build from './vite.build.ts';
import { defineConfig, mergeConfig } from 'vite';
import type { PreviewServer, ViteDevServer } from 'vite';

function installCollectors(server: PreviewServer | ViteDevServer) {
  server.middlewares.use((request, response, next) => {
    if (request.method !== 'POST' || !['/api/collecte/a', '/api/collecte/b'].includes(request.url ?? '')) return next();
    request.resume();
    response.writeHead(request.headers['x-demo-failure'] === '1' ? 503 : 204).end();
  });
}

export default defineConfig(({ command, isPreview, mode }) => mergeConfig(build, {
  plugins: [
    mode === 'coedition' && {
      name: 'sessions-locales', configureServer: installSessions, configurePreviewServer: installSessions,
    },
    { name: 'collecte-demo', configureServer: installCollectors, configurePreviewServer: installCollectors },
  ],
  resolve: { tsconfigPaths: command === 'serve' && !isPreview },
}));
