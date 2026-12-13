import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const archives = join(root, 'dist', 'npm');
const build = join(root, 'dist', 'verification');
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Exécutez npm run test:package.');

function runNpm(args, cwd, capture = false) {
  const result = spawnSync(process.execPath, [npm, ...args], {
    cwd,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`npm ${args.join(' ')} a échoué.`);
  return result.stdout;
}

await mkdir(archives, { recursive: true });
const output = runNpm(['pack', '--workspace', 'formesquisse-builder', '--pack-destination', archives, '--json'], root, true);
const [{ filename, files }] = JSON.parse(output);
const expected = ['dist/index.js', 'dist/index.d.ts', 'editor.css', 'survey.css', 'LICENSE', 'README.md'];
const missing = expected.filter((name) => !files.some(({ path }) => path === name));
if (missing.length) throw new Error(`Fichiers manquants dans ${filename} : ${missing.join(', ')}`);

await rm(build, { force: true, recursive: true });
await mkdir(build);
await cp(join(root, 'apps', 'demo', 'dist'), join(build, 'formesquisse-builder'), { recursive: true });

const generated = new Set(['node_modules', 'dist', 'package-lock.json']);
for (const example of ['react', 'ssr']) {
  const project = await mkdtemp(join(tmpdir(), `formesquisse-${example}-`));
  try {
    await cp(join(root, 'examples', example), project, {
      recursive: true,
      filter: (path) => !generated.has(basename(path)),
    });
    runNpm(['install', '--strict-peer-deps', '--no-audit', '--no-fund', join(archives, filename)], project);
    runNpm(['ls', 'react', 'react-dom', 'formesquisse-builder', 'vite', 'esbuild', '--depth=0'], project);
    runNpm(['run', 'build'], project);
    await cp(join(project, 'dist'), join(build, `exemple-${example}`), { recursive: true });
  } finally {
    await rm(project, { force: true, recursive: true });
  }
}
console.log(`Archive vérifiée : dist/npm/${filename}`);
