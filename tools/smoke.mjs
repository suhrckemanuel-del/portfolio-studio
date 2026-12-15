// The gate before a deploy: `npm run smoke`, after `npm run build`. Serves dist/ with its own headers
// (the Content-Security-Policy included) and opens every kind of page in headless Chrome:
//   the room (it loads and draws), the site in the monitor (index, a case, the library), a shared link
//   (/?open=<id> arrives on the screen with the piece open), every built page, the 404 page.
// Fails on any console error (a CSP violation is one), any host but Google Fonts, a page that is missing
// its link preview tags, a preview image that is missing, or a room that never draws.
// Works without a graphics card (GitHub's runners): WebGL then runs on SwiftShader, and frame rate is not judged here.
//   node tools/smoke.mjs [--port 4197] [--quick] [--chromium]   --quick: only the first built page; --chromium: as on CI
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pagePath, siteAddress } from '../os/lib/pieces.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const port = arg('port', '4197'), base = `http://127.0.0.1:${port}`;
const ALLOWED = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const problems = [], results = [];
const bad = (where, what) => problems.push(`${where}: ${what}`);

try { await stat(resolve(root, 'dist/index.html')); } catch { console.error('smoke: dist/ is missing. Run npm run build first.'); process.exit(1); }
const pieces = JSON.parse(await readFile(resolve(root, 'dist/content/projects.json'), 'utf8')).projects;

const server = spawn(process.execPath, [resolve(root, 'tools/serve.mjs'), port, '--dir', 'dist'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
let browser;
const flags = ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
// On CI (or with --chromium): Playwright's own Chromium, WebGL on SwiftShader. Locally: the installed Chrome.
const bundled = process.argv.includes('--chromium') || !!process.env.CI;
if (!bundled) { try { browser = await chromium.launch({ channel: 'chrome', headless: true, args: flags }); } catch { /* no Chrome: use Chromium */ } }
if (!browser) browser = await chromium.launch({ headless: true, args: [...flags, '--use-angle=swiftshader', '--use-gl=angle'] });
console.log('smoke: ' + browser.version() + (bundled ? ' (Playwright Chromium, SwiftShader)' : ''));

async function visit(path, label, test, expect404 = false) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [], hosts = new Set();
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('request', r => { const h = new URL(r.url()).host; if (h !== `127.0.0.1:${port}`) hosts.add(h); });
  let status = 0, extra = {};
  try {
    const res = await page.goto(base + path, { waitUntil: 'load', timeout: 30000 });
    status = res ? res.status() : 0;
    if (test) extra = (await test(page)) || {};
  } catch (e) { errors.push('did not finish: ' + e.message.split('\n')[0]); }
  for (const e of errors) if (!(expect404 && /status of 404/.test(e))) bad(label, 'console error: ' + e);
  for (const h of hosts) if (!ALLOWED.includes(h)) bad(label, 'request to another host: ' + h);
  results.push({ page: label, status, ...extra });
  await page.close();
  return status;
}

// the room: it loads, finds the content and draws its first frames
await visit('/?t=9', 'room', async page => {
  await page.waitForFunction(() => window.studio && document.body.classList.contains('ready'), null, { timeout: 45000 });
  await page.waitForTimeout(1500);
  const drawn = await page.evaluate(() => window.studio.renderer.info.render.frame);
  if (!(drawn > 3)) bad('room', 'drew no frames');
  return { frames: drawn };
});
// the site in the monitor, alone
const firstCase = pieces.find(p => p.kind === 'case');
await visit('/os/index.html', 'site: index', async page => {
  await page.waitForFunction(() => document.documentElement.classList.contains('ready'), null, { timeout: 15000 });
  return { rows: await page.locator('#rows .row').count(), pages: await page.locator('#bar-apps [data-app]').count() - 1 };
});
if (firstCase) await visit(`/os/index.html#cases/${firstCase.id}`, 'site: a case', async page => {
  await page.waitForSelector('.prose h2', { timeout: 15000 });
});
await visit('/os/index.html#library', 'site: library', async page => {
  await page.waitForSelector('.library h1', { timeout: 15000 });
});
await visit('/os/index.html#teaching', 'site: teaching', async page => {
  await page.waitForSelector('.library h1', { timeout: 15000 });
});
// the room's second screen: the laptop shows the teaching hub, and the camera can fly into it
await visit('/?t=9&view=laptop', 'room: laptop', async page => {
  await page.waitForFunction(() => window.studio && window.studio.mode === 'screen', null, { timeout: 45000 });
  const hash = await page.evaluate(() => document.querySelector('#hub-layer iframe')?.contentWindow.location.hash);
  if (hash !== '#teaching') bad('room: laptop', `the laptop shows ${hash}, expected #teaching`);
  return { laptop: hash };
});
// a shared link: the room flies into the screen with the piece open
const shared = pieces.find(p => siteAddress(p));
if (shared) await visit(`/?open=${shared.id}&t=9`, 'shared link', async page => {
  await page.waitForFunction(() => window.studio && window.studio.mode === 'screen', null, { timeout: 45000 });
  const hash = await page.evaluate(() => document.querySelector('#os-layer iframe').contentWindow.location.hash);
  if (hash !== '#' + siteAddress(shared)) bad('shared link', `arrived at ${hash}, expected #${siteAddress(shared)}`);
  return { arrivedAt: hash };
});

// the built pages: status, link preview tags, preview image, no script
const pages = ['/work/', ...pieces.map(pagePath).filter(Boolean)];
for (const path of process.argv.includes('--quick') ? pages.slice(0, 2) : pages) {
  await visit(path, path, async page => {
    const tags = await page.evaluate(() => Object.fromEntries(['og:title', 'og:description', 'og:image', 'twitter:card']
      .map(k => [k, document.querySelector(`meta[property="${k}"], meta[name="${k}"]`)?.content || ''])));
    for (const [k, v] of Object.entries(tags)) if (!v) bad(path, `has no ${k}`);
    const image = new URL(tags['og:image'] || '/', base).pathname;
    try { await stat(resolve(root, 'dist', image.slice(1))); } catch { bad(path, `preview image ${image} is missing`); }
    if (await page.locator('script').count()) bad(path, 'has a script; the built pages need none');
    if (!(await page.locator('a[href^="/?open="], a[href="/"]').count())) bad(path, 'has no way into the studio');
  });
}
const status404 = await visit('/no-such-page/', '404', null, true);
if (status404 !== 404) bad('404', `answered ${status404}, not 404`);
const headers = await fetch(base + '/').then(r => r.headers.get('content-security-policy'));
if (!headers || !/frame-ancestors 'self'/.test(headers)) bad('headers', 'no Content-Security-Policy with frame-ancestors on /');

await browser.close();
server.kill();
console.log(JSON.stringify({ results, problems }, null, 2));
if (problems.length) { console.error(`\nsmoke: ${problems.length} problem${problems.length === 1 ? '' : 's'}`); process.exit(1); }
console.log(`smoke: ok. ${results.length} pages under the site's own headers.`);
