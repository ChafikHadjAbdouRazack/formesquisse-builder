import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import GithubSlugger from 'github-slugger';
import { marked } from 'marked';

// The installation page uses paths relative to the generated site.
const site = 'dist/pages';
const links = [];
const anchors = new Map();
const notes = readFileSync('docs/notes-de-version.md', 'utf8');
const released = /^## (\d+\.\d+\.\d+) · (?!En préparation)/m.exec(notes)?.[1];
const { version, repository, homepage } = JSON.parse(readFileSync('packages/builder/package.json', 'utf8'));
const github = 'https://github.com/ChafikHadjAbdouRazack/formesquisse-builder';
if (repository.url !== `git+${github}.git` || homepage !== 'https://chafikhadjabdourazack.github.io/formesquisse-builder/') {
  throw new Error('Vérifiez les adresses GitHub et Pages du paquet formesquisse-builder.');
}
if (!released || !notes.startsWith('# Notes de version\n\n## ' + version + ' · ')) {
  throw new Error('Vérifiez la version du paquet et les notes de version.');
}
for (const file of ['README.md', 'docs/pages/installation.md', 'docs/api-react.md']) {
  if (!readFileSync(file, 'utf8').includes('https://www.npmjs.com/package/formesquisse-builder/v/' + released + ')')) {
    throw new Error(`${file} doit référencer la version publiée ${released} sur npm.`);
  }
}
for (const file of globSync(['README.md', 'CONTRIBUTING.md', 'SECURITY.md', 'docs/*.md', 'packages/builder/README.md'])) {
  const ids = new Set();
  const slugger = new GithubSlugger();
  marked.walkTokens(marked.lexer(readFileSync(file, 'utf8')), token => {
    if (token.type === 'heading') ids.add(slugger.slug(token.text));
    if (token.type === 'link' || token.type === 'image') links.push([file, token.href]);
  });
  anchors.set(resolve(file), ids);
}

for (const file of globSync(site + '/**/index.html')) {
  const html = readFileSync(file, 'utf8');
  anchors.set(resolve(file), new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), match => match[1])));
  for (const [, href] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) links.push([file, href]);
}

let checked = 0;
for (const [file, href] of links) {
  const [path, fragment] = href.split('#').map(decodeURIComponent);
  let target;
  if (path.startsWith(homepage)) {
    target = join(site, decodeURIComponent(new URL(href).pathname));
  } else if (path.startsWith(github + '/blob/main/')) {
    target = path.slice((github + '/blob/main/').length);
  } else if (path.startsWith(github + '/actions/workflows/')) {
    target = join('.github/workflows', path.slice((github + '/actions/workflows/').length));
  } else if (path.startsWith(new URL(homepage).origin + '/')) {
    throw new Error(`Lien Pages hors du projet dans ${file} : ${href}`);
  } else {
    if (/^[a-z][\w+.-]*:|^\/\//i.test(href)) continue;
    target = !path ? file : path.startsWith('/') ? join(site, path) : join(dirname(file), path);
  }
  if (path.endsWith('/')) target = join(target, 'index.html');
  checked++;
  if (!existsSync(target) || (fragment && !anchors.get(resolve(target))?.has(fragment))) {
    console.error(file, '→', href);
    process.exitCode = 1;
  }
}
console.log(checked, 'liens locaux vérifiés dans les guides et le site compilé.');
