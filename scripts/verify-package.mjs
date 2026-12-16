import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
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

async function pack() {
  await mkdir(archives, { recursive: true });
  const output = runNpm(['pack', '--workspace', 'formesquisse-builder', '--pack-destination', archives, '--json'], root, true);
  const [{ filename, files }] = JSON.parse(output);
  const expected = ['dist/index.js', 'dist/index.d.ts', 'editor.css', 'survey.css', 'LICENSE', 'README.md'];
  const missing = expected.filter((name) => !files.some(({ path }) => path === name));
  if (missing.length) throw new Error(`Fichiers manquants dans ${filename} : ${missing.join(', ')}`);
  return join(archives, filename);
}

// Preserve relative imports of the shared example and fixtures without copying the workspace or its aliases.
async function copyDemo(directory) {
  for (const path of [
    'LICENSE', 'docs/exemples/portabilite-creator.json', 'docs/exemples/portabilite-creator-theme.json',
    'examples/react/src', 'apps/demo/src', 'apps/demo/index.html', 'apps/demo/package.json', 'apps/demo/vite.build.ts',
  ]) {
    await cp(join(root, path), join(directory, path), { recursive: true });
  }
  return join(directory, 'apps/demo');
}

const archive = process.argv[2] ? resolve(process.argv[2]) : await pack();
const { version } = JSON.parse(await readFile(join(root, 'packages/builder/package.json'), 'utf8'));
const bytes = await readFile(archive);
const integrity = 'sha512-' + createHash('sha512').update(bytes).digest('base64');
console.log(`SHA-256 ${createHash('sha256').update(bytes).digest('hex')}  ${basename(archive)}`);
await rm(build, { force: true, recursive: true });
await mkdir(build, { recursive: true });

const generated = new Set(['node_modules', 'dist', 'package-lock.json']);
for (const example of ['react', 'ssr', 'demo']) {
  const directory = await mkdtemp(join(tmpdir(), `formesquisse-${example}-`));
  try {
    const demo = example === 'demo';
    const project = demo ? await copyDemo(directory) : directory;
    if (!demo) {
      await cp(join(root, 'examples', example), project, {
        recursive: true,
        filter: (path) => !generated.has(basename(path)),
      });
    }
    runNpm(['install', '--strict-peer-deps', '--no-audit', '--no-fund', archive], project);
    const lock = JSON.parse(await readFile(join(project, 'package-lock.json'), 'utf8'));
    const installed = lock.packages['node_modules/formesquisse-builder'];
    if (installed?.integrity !== integrity || installed.version !== version) {
      throw new Error(`L’installation de ${example} ne correspond pas à l’archive de la version ${version}.`);
    }
    runNpm(['ls', 'react', 'react-dom', 'formesquisse-builder', 'survey-core', 'vite', 'esbuild', '--depth=0'], project);
    runNpm(demo ? ['run', 'build', '--', '--config', 'vite.build.ts'] : ['run', 'build'], project);
    await cp(join(project, 'dist'), join(build, demo ? 'formesquisse-builder' : `exemple-${example}`), { recursive: true });
  } finally {
    await rm(directory, { force: true, recursive: true });
  }
}
console.log(`Archive vérifiée : ${archive}`);
