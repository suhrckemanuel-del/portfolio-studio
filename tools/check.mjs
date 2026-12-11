// Headless browser check on the real GPU: loads the page, runs input steps,
// takes screenshots and measures the frame rate.
//
// Usage:
//   node tools/check.mjs                         one screenshot + fps of the default page
//   node tools/check.mjs --query "t=4&view=desk" --name desk
//   node tools/check.mjs --steps steps.json      scripted input, see below
//   node tools/check.mjs --width 390 --height 844 --name phone
//   node tools/check.mjs --path "os/index.html#cases/contractor-search" --name os-case     another page of the site
//
// steps.json is an array, each item one of:
//   {"wait": 1000}  {"move": [x, y]}  {"click": [x, y]}  {"drag": [x1, y1, x2, y2]}
//   {"key": "Escape"}  {"wheel": 300}  {"shot": "name"}
//
// Starts its own server unless --url is given. Screenshots go to shots/.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const width = Number(arg('width', 1920)), height = Number(arg('height', 1080));
const name = arg('name', 'page'), query = arg('query', ''), port = arg('port', '4199');
let url = arg('url', '');
let server;
if (!url) {
  server = spawn(process.execPath, [resolve(root, 'tools/serve.mjs'), port], { stdio: 'ignore' });
  url = `http://127.0.0.1:${port}/${arg('path', '')}`;
  await new Promise(r => setTimeout(r, 600));
}
if (query) { const [page, hash] = url.split('#'); url = page + (page.includes('?') ? '&' : '?') + query + (hash ? '#' + hash : ''); }
await mkdir(resolve(root, 'shots'), { recursive: true });

const browser = await chromium.launch({
  channel: arg('channel', 'chrome'), // the installed Chrome, so the real GPU is used
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'],
});
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push(String(e)));
const requests = new Set();
page.on('request', r => { const h = new URL(r.url()).host; if (!h.startsWith('127.0.0.1')) requests.add(h); });

const shot = async n => { const f = resolve(root, 'shots', n + '.png'); await page.screenshot({ path: f }); console.log('shot', f); };
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(Number(arg('settle', 2500)));

const stepsFile = arg('steps', '');
if (stepsFile) {
  for (const s of JSON.parse(await readFile(resolve(stepsFile), 'utf8'))) {
    if (s.wait) await page.waitForTimeout(s.wait);
    if (s.move) await page.mouse.move(...s.move, { steps: 12 });
    if (s.click) await page.mouse.click(...s.click);
    if (s.drag) { await page.mouse.move(s.drag[0], s.drag[1]); await page.mouse.down(); await page.mouse.move(s.drag[2], s.drag[3], { steps: 16 }); await page.mouse.up(); }
    if (s.key) await page.keyboard.press(s.key);
    if (s.wheel) await page.mouse.wheel(0, s.wheel);
    if (s.shot) await shot(s.shot);
  }
} else {
  await shot(name);
}

const fps = await page.evaluate(() => new Promise(done => {
  let n = 0; const t0 = performance.now();
  const tick = t => { n++; t - t0 < 3000 ? requestAnimationFrame(tick) : done(Math.round(n / ((t - t0) / 1000))); };
  requestAnimationFrame(tick);
}));
const gpu = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2');
  const e = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown';
});
console.log(JSON.stringify({ url, viewport: `${width}x${height}`, fps, gpu, externalHosts: [...requests], errors }, null, 2));
await browser.close();
server?.kill();
process.exit(errors.length ? 1 : 0);
