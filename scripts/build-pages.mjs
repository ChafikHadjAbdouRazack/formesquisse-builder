import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import GithubSlugger from 'github-slugger';
import { Marked, Renderer, marked } from 'marked';

const root = new URL('../', import.meta.url);
const output = new URL('dist/pages/formesquisse-builder/', root);
const repository = 'https://github.com/ChafikHadjAbdouRazack/formesquisse-builder';
const repositoryFiles = new URL(`${repository}/blob/main/`);
const compatibilityPath = 'docs/compatibilite-json.md';
const guidePath = 'docs/pages/installation.md';
const screenshot = 'panneaux-et-mise-en-page.png';

const [readme, guide, compatibility] = await Promise.all(
  ['README.md', guidePath, compatibilityPath].map((path) => readFile(new URL(path, root), 'utf8')),
);

const readmeTokens = marked.lexer(readme);
function readmeSection(title, endDepth) {
  const start = readmeTokens.findIndex((token) => token.type === 'heading' && token.depth === 3 && token.text === title);
  if (start === -1) throw new Error(`Section « ${title} » introuvable dans README.md.`);
  const end = readmeTokens.findIndex((token, index) => index > start && token.type === 'heading' && token.depth <= endDepth);
  return readmeTokens.slice(start, end === -1 ? undefined : end);
}

const api = [
  ...readmeSection('API', 2),
  ...readmeSection('Format du thème', 3),
  ...readmeSection('Formats JSON et CSV', 3),
];
api[0] = marked.lexer('# API React')[0];
const apiSlugger = new GithubSlugger();
const headingIds = new Map([[api[0], apiSlugger.slug('API')]]);
for (const token of api.slice(1)) {
  if (token.type !== 'heading') continue;
  headingIds.set(token, apiSlugger.slug(token.text));
  token.depth -= 1;
}
const apiAnchors = new Set(headingIds.values());

function renderMarkdown(tokens, source, prefix) {
  const slugger = new GithubSlugger();
  const renderer = new Renderer();

  renderer.heading = function (token) {
    const id = headingIds.get(token) ?? slugger.slug(token.text);
    return `<h${token.depth} id="${id}">${this.parser.parseInline(token.tokens)}</h${token.depth}>\n`;
  };

  renderer.link = function (token) {
    if (source === guidePath || /^[a-z][\w+.-]*:|^\/\//i.test(token.href)) {
      return Renderer.prototype.link.call(this, token);
    }
    const url = new URL(token.href, new URL(source, repositoryFiles));
    const path = decodeURIComponent(url.pathname.slice(repositoryFiles.pathname.length));
    let href = url.href;

    if (path === compatibilityPath) href = `${prefix}compatibilite/${url.hash}`;
    if (path.startsWith('docs/exemples/')) href = `${prefix}${path.slice('docs/'.length)}${url.hash}`;
    if (path === 'README.md' && apiAnchors.has(decodeURIComponent(url.hash.slice(1)))) {
      href = `${prefix}api/${url.hash}`;
    }

    return Renderer.prototype.link.call(this, { ...token, href });
  };

  renderer.table = function (token) {
    const table = Renderer.prototype.table.call(this, token);
    return `<div class="table-scroll" role="region" aria-label="Tableau" tabindex="0">${table}</div>\n`;
  };

  return new Marked({ renderer }).parser(tokens);
}

function page({ title, path, tokens, source }) {
  const prefix = path ? '../' : './';
  const navigation = [
    ['', 'Guide React'],
    ['api/', 'API'],
    ['compatibilite/', 'Compatibilité JSON'],
  ].map(([link, label]) => {
    const current = path === link ? ' aria-current="page"' : '';
    return `<a href="${prefix}${link}"${current}>${label}</a>`;
  }).join('\n          ');
  const demoLink = `<a class="button" href="${prefix}demo/">Ouvrir la démo</a>`;
  const introduction = path ? '' : `<section class="hero" aria-labelledby="titre">
      <div>
        <h1 id="titre">Formesquisse Builder</h1>
        <p>Créez des formulaires multipages, définissez leurs règles et testez leur rendu dans un éditeur React open source.</p>
        ${demoLink}
      </div>
      <img src="./media/${screenshot}" width="1440" height="1250" alt="L’éditeur avec la palette de questions, le formulaire et les propriétés du champ sélectionné">
    </section>`;

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="${prefix}style.css">
</head>
<body>
  <a class="skip-link" href="#contenu">Aller au contenu</a>
  <header class="site-header">
    <div class="shell header-content">
      <a class="brand" href="${prefix}"><span class="brand-mark" aria-hidden="true"></span>Formesquisse Builder</a>
      <nav aria-label="Documentation">
        ${navigation}
      </nav>
      ${path ? demoLink : ''}
    </div>
  </header>
  <main id="contenu" class="shell">
    ${introduction}
    <article class="document${path === 'compatibilite/' ? ' document-wide' : ''}">
      ${renderMarkdown(tokens, source, prefix)}
    </article>
  </main>
  <footer class="site-footer">
    <div class="shell footer-content">
      <a href="${repository}">Code source sur GitHub</a>
      <a href="${prefix}licence.txt">Licence MIT</a>
    </div>
  </footer>
</body>
</html>
`;
}

await rm(output, { force: true, recursive: true });
await mkdir(new URL('media/', output), { recursive: true });

const pages = [
  { title: 'Formesquisse Builder · Guide React', path: '', tokens: marked.lexer(guide), source: guidePath },
  { title: 'API React · Formesquisse Builder', path: 'api/', tokens: api, source: 'README.md' },
  { title: 'Compatibilité JSON · Formesquisse Builder', path: 'compatibilite/', tokens: marked.lexer(compatibility), source: compatibilityPath },
];

await Promise.all([
  ...pages.map(async (entry) => {
    const directory = new URL(entry.path, output);
    await mkdir(directory, { recursive: true });
    await writeFile(new URL('index.html', directory), page(entry));
  }),
  cp(new URL('docs/pages/style.css', root), new URL('style.css', output)),
  cp(new URL('LICENSE', root), new URL('licence.txt', output)),
  cp(new URL(`docs/captures/${screenshot}`, root), new URL(`media/${screenshot}`, output)),
  cp(new URL('docs/exemples/', root), new URL('exemples/', output), { recursive: true }),
]);
console.log('Guide GitHub Pages compilé dans dist/pages/formesquisse-builder/.');
