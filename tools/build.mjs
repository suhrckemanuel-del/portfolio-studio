// Builds the site that goes online: `npm run build` writes dist/.
//
//   node tools/build.mjs                 everything, with a preview image per piece (needs Chrome or Playwright's Chromium)
//   node tools/build.mjs --no-images     skip the preview images (faster; the pages still name them)
//
// dist/ holds:
//   the room, the site in the monitor and content/, copied from an allow-list (no tools, prompts, blender, READMEs)
//   only the files of vendor/three/ that the pages import
//   /work/<id>/ and /library/<id>/   one page per entry of content/projects.json, readable with no JavaScript
//   /work/                           the list of all work, also where /plain/ leads until run 4
//   /og/<id>.png, /og/home.png       1200 x 630 link preview images, made with headless Chrome
//   sitemap.xml, robots.txt, llms.txt, 404.html, _headers (security headers), _redirects
// The site's address comes from content/site.json ("url"), or the SITE_URL environment variable.
// Run `npm run validate` first: this script trusts the content to be valid.
import { readFile, writeFile, mkdir, rm, cp, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KINDS, textOf, siteAddress, isWork, pagePath, programOf } from '../os/lib/pieces.js';
import { markdownHtml, esc } from './lib/markdown-html.mjs';
import * as T from './lib/templates.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const out = resolve(root, 'dist');
const images = !process.argv.includes('--no-images');
const R = p => resolve(root, p);
const json = async p => JSON.parse(await readFile(R(p), 'utf8'));
const write = async (p, text) => { const f = resolve(out, p.replace(/^\//, '')); await mkdir(dirname(f), { recursive: true }); await writeFile(f, text); };
const t0 = Date.now();

const site = await json('content/site.json');
const SITE = (process.env.SITE_URL || site.url || '').replace(/\/+$/, '');
if (!/^https:\/\/[^/]+$/.test(SITE)) { console.error('build: content/site.json "url" must be the https address of the site, with no path'); process.exit(1); }
const profile = await json('content/profile.json');
// drafts ("draft": true) are for the owner to check locally with ?drafts; they never go online
const source = await json('content/projects.json');
const all = source.projects.filter(p => !p.draft);
const apps = new Set(await json('os/apps/apps.json'));
const has = id => apps.has(id);

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

// ------------------------------------------------------------------ 1. copy the site from an allow-list
const skip = f => /(^|[\\/])(README\.md|\.[^\\/]+)$/.test(f);
for (const d of ['room', 'os', 'content']) await cp(R(d), resolve(out, d), { recursive: true, filter: f => !skip(f) });
// the published list holds no drafts, not even their text
await writeFile(resolve(out, 'content/projects.json'), JSON.stringify({ ...source, projects: all }, null, 2) + '\n');

// vendor/three: only the files reachable from the pages' imports
const MAP = { three: 'vendor/three/three.module.js' };
const resolveSpec = (spec, from) => {
  if (MAP[spec]) return MAP[spec];
  if (spec.startsWith('three/addons/')) return 'vendor/three/addons/' + spec.slice('three/addons/'.length);
  if (spec.startsWith('.')) return posix.join(posix.dirname(from), spec);
  return null;                                     // full addresses are not followed (there are none)
};
const IMPORT = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g;
const seen = new Set();
const trace = async f => {
  if (seen.has(f)) return; seen.add(f);
  let code; try { code = await readFile(R(f), 'utf8'); } catch { return; }
  for (const m of code.matchAll(IMPORT)) { const t = resolveSpec(m[1] || m[2] || m[3], f); if (t && !t.includes('${')) await trace(t); }
};
await trace('room/main.js');
for (const id of apps) await trace(`os/apps/${id}/app.js`);
await trace('os/shell.js');
const vendor = [...seen].filter(f => f.startsWith('vendor/'));
for (const f of vendor) { await mkdir(dirname(resolve(out, f)), { recursive: true }); await cp(R(f), resolve(out, f)); }

// ------------------------------------------------------------------ 2. the pages of the pieces
const name = profile.name || '';
const focus = (profile.focus || []).filter(Boolean);
const ctx = { SITE, name, focus, profile };
const work = all.filter(isWork), library = all.filter(p => p.kind === 'library');
const teaching = all.filter(p => p.kind === 'training'), life = all.filter(p => p.kind === 'life');
const paged = all.filter(pagePath);           // a pastime has no page of its own
// a same-site address is printed as a path from the root, so the pages work on any host and locally
const rel = u => (u.startsWith(SITE + '/') ? u.slice(SITE.length) : u);

for (const p of paged) {
  const textPath = textOf(p);
  let body = '';
  if (textPath) body = markdownHtml(await readFile(R(textPath), 'utf8'), { base: `${SITE}/${textPath}`, site: SITE, rel });
  const studio = siteAddress(p, has) ? '/?open=' + encodeURIComponent(p.id) : '';
  const others = paged.filter(q => q !== p);
  await write(pagePath(p) + 'index.html', T.piece(ctx, p, { body, studio, others, demoBuilt: p.demo && has(programOf(p.demo)) }));
}
await write('work/index.html', T.list(ctx, work, library, teaching, life));
await write('404.html', T.notFound(ctx));
await write('work/work.css', await readFile(R('tools/lib/work.css'), 'utf8'));

// ------------------------------------------------------------------ 3. the room and the site in the monitor: tags for link previews
const head = (title, description, image, path) => T.meta({ SITE, title, description, image, path });
const homeDesc = [focus.join(', '), 'A studio you can walk into, with the work on the shelf and a website on the screen.'].filter(Boolean).join('. ');
let room = await readFile(R('index.html'), 'utf8');
room = room.replace(/<title>[^<]*<\/title>/, `<title>${esc([name, 'Studio'].filter(Boolean).join(' · '))}</title>\n`
  + head([name, 'Studio'].filter(Boolean).join(' · '), homeDesc, '/og/home.png', '/')
  + '\n<link rel="alternate" type="text/html" href="/work/">');
await write('index.html', room);
let osPage = await readFile(R('os/index.html'), 'utf8');
osPage = osPage.replace(/<title>[^<]*<\/title>/, `<title>${esc([name, 'Portfolio'].filter(Boolean).join(' · '))}</title>\n`
  + head([name, 'Portfolio'].filter(Boolean).join(' · '), homeDesc, '/og/home.png', '/os/'));
await write('os/index.html', osPage);

// ------------------------------------------------------------------ 4. for search engines and for models
const urls = ['/', '/work/', ...paged.map(pagePath)];
await write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + urls.map(u => `  <url><loc>${esc(SITE + u)}</loc></url>`).join('\n') + '\n</urlset>\n');
await write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
await write('llms.txt', T.llms(ctx, work, library, teaching, life));

// ------------------------------------------------------------------ 5. headers and redirects for the host (Cloudflare Pages)
const importMap = room.match(/<script type="importmap">([\s\S]*?)<\/script>/);
const hashes = importMap ? [`'sha256-${createHash('sha256').update(importMap[1]).digest('base64')}'`] : [];
const CSP = [
  "default-src 'self'",
  `script-src 'self' ${hashes.join(' ')}`.trim(),
  "style-src 'self' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "media-src 'self'",
  "connect-src 'self'",
  "frame-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'self'",
  'upgrade-insecure-requests',
].join('; ');
await write('_headers', [
  '# Written by tools/build.mjs. Change the build, not this file.',
  '/*',
  `  Content-Security-Policy: ${CSP}`,
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  Permissions-Policy: accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()',
  '  Cross-Origin-Opener-Policy: same-origin',
  '  Strict-Transport-Security: max-age=31536000',
  '',
  '/og/*',
  '  Cache-Control: public, max-age=86400',
  '',
].join('\n'));
await write('_redirects', '# Written by tools/build.mjs. The plain page (run 4) lives at /work/ for now.\n/plain /work/ 302\n/plain/ /work/ 302\n');

// ------------------------------------------------------------------ 6. link preview images
let made = 0;
if (images) {
  const { chromium } = await import('playwright');
  let browser;
  try { browser = await chromium.launch({ channel: 'chrome', headless: true }); }
  catch { browser = await chromium.launch({ headless: true }); }       // in CI: Playwright's own Chromium
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  const shoot = async (html, file) => {
    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await mkdir(resolve(out, 'og'), { recursive: true });
    await page.screenshot({ path: resolve(out, 'og', file), type: 'png' });
    made++;
  };
  await shoot(T.card({ name, kicker: 'Portfolio', title: name, lines: focus, home: true }), 'home.png');
  for (const p of paged) {
    const kind = KINDS[p.kind]?.label || '';
    await shoot(T.card({ name, kicker: [p.kind === 'case' && p.type ? p.type : kind, p.year].filter(Boolean).join(' · '), code: p.code, title: p.title, lines: [] , slot: p.object?.slot }), p.id + '.png');
  }
  await browser.close();
}

// ------------------------------------------------------------------ report
const count = async d => { let n = 0, b = 0; for (const e of await readdir(d, { withFileTypes: true })) {
  const f = join(d, e.name); if (e.isDirectory()) { const c = await count(f); n += c.n; b += c.b; } else { n++; b += (await stat(f)).size; } } return { n, b }; };
const size = await count(out);
console.log(`build: dist/ for ${SITE}. ${paged.length} pages of pieces, ${made} preview images, ${vendor.length} files of three.js, `
  + `${size.n} files, ${(size.b / 1048576).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(1)} s.`);
