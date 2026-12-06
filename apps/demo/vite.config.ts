import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ command, isPreview }) => ({
  base: './',
  plugins: [react()],
  build: { license: { fileName: 'licenses.md' } },
  resolve: {
    // La compilation de production utilise les exports du paquet compilé.
    tsconfigPaths: command === 'serve' && !isPreview,
  },
}));
