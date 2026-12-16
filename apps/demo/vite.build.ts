import { appendFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [
    react(),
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
  resolve: { dedupe: ['react', 'react-dom', 'formesquisse-builder'] },
});
