import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ command, isPreview }) => ({
  plugins: [react()],
  resolve: {
    // La compilation de production utilise les exports du paquet compilé.
    tsconfigPaths: command === 'serve' && !isPreview,
  },
}));
