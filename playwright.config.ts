import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4175/';

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL, trace: 'retain-on-failure', viewport: { width: 1440, height: 1000 } },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' }, testMatch: '**/compatibilite.spec.ts' },
    { name: 'webkit', use: { browserName: 'webkit' }, testMatch: ['**/compatibilite.spec.ts', '**/documentation.spec.ts'] },
  ],
  webServer: {
    command: 'npm run preview -- --mode coedition --outDir ../../dist/verification --host 127.0.0.1 --port 4175 --strictPort',
    url: `${baseURL}formesquisse-builder/`,
  },
});
