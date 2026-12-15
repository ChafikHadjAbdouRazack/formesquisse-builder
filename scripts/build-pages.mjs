import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import GithubSlugger from 'github-slugger';
import { Marked, Renderer, marked } from 'marked';

const root = new URL('../', import.meta.url);
const output = new URL('dist/pages/formesquisse-builder/', root);
const manifest = JSON.parse(await readFile(new URL('packages/builder/package.json', root), 'utf8'));
const repository = manifest.repository.url.replace(/^git\+/, '').replace(/\.git$/, '');
const repositoryFiles = new URL(`${repository}/blob/main/`);
const compatibilityPath = 'docs/compatibilite-json.md';
const guidePath = 'docs/pages/installation.md';
const screenshot = 'concepteur.png';

const apiPath = 'docs/api-react.md';
const authorPath = 'docs/guide.md';
const securityPath = 'SECURITY.md';
const [api, guide, compatibility, author, security] = await Promise.all(
  [apiPath, guidePath, compatibilityPath, authorPath, securityPath].map(async path => marked.lexer(await readFile(new URL(path, root), 'utf8'))),
);

function renderMarkdown(tokens, source, prefix) {
  const slugger = new GithubSlugger();
  const renderer = new Renderer();
  let section;

  renderer.heading = function (token) {
    const id = slugger.slug(token.text);
    section = id;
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
    if (path === apiPath) href = `${prefix}api/${url.hash}`;
    if (path === authorPath) href = `${prefix}guide/${url.hash}`;
    if (path === securityPath) href = `${prefix}securite/${url.hash}`;
    if (path === 'README.md' && url.hash === '#installation') href = `${prefix}#installation`;

    return Renderer.prototype.link.call(this, { ...token, href });
  };

  renderer.table = function (token) {
    const table = Renderer.prototype.table.call(this, token);
    return `<div class="table-scroll" role="region" aria-labelledby="${section}" tabindex="0">${table}</div>\n`;
  };

  renderer.code = function (token) {
    return Renderer.prototype.code.call(this, token).replace('<pre>', '<pre tabindex="0">');
  };

  return new Marked({ renderer }).parser(tokens);
}

function page({ title, path, tokens, source }) {
  const prefix = path ? '../' : './';
  const navigation = [
    ['', 'Guide React'],
    ['guide/', 'Conception'],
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
      <img src="./media/${screenshot}" width="1440" height="1020" alt="L’éditeur avec la palette de questions, le formulaire et les propriétés du champ sélectionné">
    </section>`;

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="${prefix}style.css">
  <script src="${prefix}defilement.js" defer></script>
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
      <a href="${prefix}securite/">Signaler une faille</a>
      <a href="${prefix}demo/licenses.md">Licences des dépendances</a>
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
  { title: 'Formesquisse Builder · Guide React', path: '', tokens: guide, source: guidePath },
  { title: 'Concevoir un formulaire · Formesquisse Builder', path: 'guide/', tokens: author, source: authorPath },
  { title: 'API React · Formesquisse Builder', path: 'api/', tokens: api, source: apiPath },
  { title: 'Compatibilité JSON · Formesquisse Builder', path: 'compatibilite/', tokens: compatibility, source: compatibilityPath },
  { title: 'Sécurité · Formesquisse Builder', path: 'securite/', tokens: security, source: securityPath },
];

await Promise.all([
  ...pages.map(async (entry) => {
    const directory = new URL(entry.path, output);
    await mkdir(directory, { recursive: true });
    await writeFile(new URL('index.html', directory), page(entry));
  }),
  cp(new URL('docs/pages/style.css', root), new URL('style.css', output)),
  cp(new URL('docs/pages/defilement.js', root), new URL('defilement.js', output)),
  cp(new URL('LICENSE', root), new URL('licence.txt', output)),
  cp(new URL(`docs/captures/${screenshot}`, root), new URL(`media/${screenshot}`, output)),
  cp(new URL('docs/exemples/', root), new URL('exemples/', output), { recursive: true }),
]);
console.log('Guide GitHub Pages compilé dans dist/pages/formesquisse-builder/.');
