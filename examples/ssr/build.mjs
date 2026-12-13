import { writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './app.mjs';

const html = renderToString(createElement(App));
await build({
  entryPoints: ['client.mjs'],
  bundle: true,
  splitting: true,
  format: 'esm',
  minify: true,
  outdir: 'dist',
});
await writeFile('dist/index.html', `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <title>Formesquisse · SSR</title>
  <link rel="stylesheet" href="./client.css">
</head>
<body>
  <div id="root">${html}</div>
  <script type="module" src="./client.js"></script>
</body>
</html>`);
