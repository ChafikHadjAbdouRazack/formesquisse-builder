import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  base: './',
  build: { license: { fileName: 'licenses.md' } },
  plugins: mode === 'recette' ? [{
    name: 'collecte-locale-de-test',
    configurePreviewServer(server) {
      let first = true;
      server.middlewares.use('/api/reponses', (request, response, next) => {
        if (request.method !== 'POST') return next();
        request.resume();
        // Simulate a transient outage. No answers are stored or logged.
        const status = first ? 503 : 204;
        first = false;
        setTimeout(() => response.writeHead(status).end(), 1500);
      });
    },
  }] : [],
}));
