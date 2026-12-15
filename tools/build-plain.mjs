// Builds the plain page: writes the content of content/ into plain/index.html, so the page reads fully
// without scripts, from file:// and for readers that are models.
//
// Usage: npm run build:plain   (node tools/build-plain.mjs)
//
// plain/index.html is both the template and the output. The build fills three marked places:
//   <!--build:head-->  title and description, from content/profile.json
//   <!--build:page-->  the page itself, drawn by renderPage() from the page's own <script id="render">
//   <script id="data"> the content as JSON, so the page can tell whether content/ changed since the build
// Running it twice gives the same file. Run it after every change in content/.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = async p => (await readFile(resolve(root, p), 'utf8')).replace(/^\uFEFF/, '');
const file = resolve(root, 'plain/index.html');
let html = await read('plain/index.html');

// keys starting with '_' are notes for editors and models working on the repo, never for the page
const clean = v => Array.isArray(v) ? v.map(clean)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !k.startsWith('_')).map(([k, x]) => [k, clean(x)]))
  : v;
const profile = clean(JSON.parse(await read('content/profile.json')));
const projects = clean(JSON.parse(await read('content/projects.json')).projects || []).filter(p => (p.kind || 'case') === 'case' && !p.draft);
const colophon = await read('content/colophon.md');
const cases = {};
for (const p of projects) {
  if (!p.caseStudy) continue;
  try { cases[p.id] = await read(p.caseStudy); } catch { console.warn('no case file for', p.id, p.caseStudy); }
}
const data = { profile, projects, colophon, cases };

// the same render function the browser runs
const code = /<script id="render">([\s\S]*?)<\/script>/.exec(html)?.[1];
if (!code) throw new Error('plain/index.html has no <script id="render">');
const renderPage = new Function(code + '\nreturn renderPage;')();

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const title = profile.name || 'Portfolio';
const desc = [profile.name, profile.headline].filter(Boolean).join(': ') + (profile.cv ? ' Case studies and CV.' : ' Case studies.');
const head = `\n<title>${esc(title)}</title>\n<meta name="description" content="${esc(desc)}">\n`;

const fill = (src, key, value) => {
  const re = new RegExp(`(<!--build:${key}-->)[\\s\\S]*?(<!--/build:${key}-->)`);
  if (!re.test(src)) throw new Error(`plain/index.html is missing <!--build:${key}-->`);
  return src.replace(re, (m, a, b) => a + value + b);
};
html = fill(html, 'head', head);
html = fill(html, 'page', renderPage(data));
// "</" and "<!--" may not appear inside a script element
html = html.replace(/(<script type="application\/json" id="data">)[\s\S]*?(<\/script>)/, (m, a, b) => a + JSON.stringify(data).replace(/</g, '\\u003c') + b);

await writeFile(file, html);
const kb = Buffer.byteLength(html) / 1024;
console.log(`plain/index.html: ${projects.length} projects, ${Object.keys(cases).length} cases, ${kb.toFixed(1)} KB`);
if (kb > 100) { console.error('over 100 KB'); process.exit(1); }
