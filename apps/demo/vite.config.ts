import { installSessions } from './session-server.ts';
import { appendFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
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

export default defineConfig(({ command, isPreview, mode }) => ({
  base: './',
  plugins: [
    react(),
    mode === 'coedition' && {
      name: 'sessions-locales', configureServer: installSessions, configurePreviewServer: installSessions,
    },
    { name: 'collecte-demo', configureServer: installCollectors, configurePreviewServer: installCollectors },
    {
      name: 'mentions-surveyjs',
      apply: 'build',
      async writeBundle({ dir }) {
        if (!dir) return;
        const license = await readFile(new URL('../../LICENSE', import.meta.url), 'utf8');
        const notice = license.replace('2026 Formesquisse Builder contributors', '2015-2026 Devsoft Baltic OÜ - http://surveyjs.io/');
        await appendFile(resolve(dir, 'licenses.md'), '\n## SurveyJS Form Library (survey-core, survey-react-ui)\n\n' + notice);
      },
    },
  ],
  build: { license: { fileName: 'licenses.md' } },
  resolve: {
    // La compilation de production utilise les exports du paquet compilé.
    dedupe: ['react', 'react-dom', 'formesquisse-builder'],
    tsconfigPaths: command === 'serve' && !isPreview,
  },
}));
