import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import GithubSlugger from 'github-slugger';
import { marked } from 'marked';

// The installation page uses paths relative to the generated site.
const site = 'dist/pages';
const links = [];
const anchors = new Map();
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
  if (/^[a-z][\w+.-]*:|^\/\//i.test(href)) continue;
  const [path, fragment] = href.split('#').map(decodeURIComponent);
  let target = !path ? file : path.startsWith('/') ? join(site, path) : join(dirname(file), path);
  if (path.endsWith('/')) target = join(target, 'index.html');
  checked++;
  if (!existsSync(target) || (fragment && !anchors.get(resolve(target))?.has(fragment))) {
    console.error(file, '→', href);
    process.exitCode = 1;
  }
}
console.log(checked, 'liens locaux vérifiés dans les guides et le site compilé.');
