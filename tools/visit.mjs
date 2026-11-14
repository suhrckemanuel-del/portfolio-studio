// Scripted visit for art review: takes the standard set of screenshots in one run.
//   node tools/visit.mjs [--tag r3] [--width 1920 --height 1080] [--slot 2] [--uncapped]
// Saves shots/<tag>-wide, -desk, -shelf, -card, -fly-mid, -fly-late, -fly-end, -back
// and prints frame rate, console errors, external hosts and how exactly the page met the
// window at the end of the flight into the screen.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const width = Number(arg('width', 1920)), height = Number(arg('height', 1080));
const tag = arg('tag', 'visit'), port = arg('port', '4198'), slot = Number(arg('slot', 1));
const server = spawn(process.execPath, [resolve(root, 'tools/serve.mjs'), port], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 600));
await mkdir(resolve(root, 'shots'), { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist',
    // --uncapped lifts the 60 fps limit, to see how much headroom there is
    ...(process.argv.includes('--uncapped') ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const errors = [], hosts = new Set();
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push(String(e)));
page.on('request', r => { const h = new URL(r.url()).host; if (!h.startsWith('127.0.0.1')) hosts.add(h); });
const shot = async n => { await page.screenshot({ path: resolve(root, 'shots', `${tag}-${n}.png`) }); };
const wait = ms => page.waitForTimeout(ms);
// screen position of a point in the room
const project = fn => page.evaluate(`(() => { const s = window.studio; const v = (${fn})(s).clone().project(s.camera);
  return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; })()`);
const mode = () => page.evaluate(() => window.studio.mode);
const fps = () => page.evaluate(() => new Promise(done => { let n = 0; const t0 = performance.now();
  const tick = t => { n++; t - t0 < 2500 ? requestAnimationFrame(tick) : done(Math.round(n / ((t - t0) / 1000))); }; requestAnimationFrame(tick); }));

await page.goto(`http://127.0.0.1:${port}/?t=9`, { waitUntil: 'load' });
await page.waitForFunction(() => window.studio, null, { timeout: 30000 });
await wait(2200);
await shot('wide');
const fpsWide = await fps();

await page.evaluate(() => { window.studio.director.go(window.studio.SHOTS.shelf, 0.4); });
await wait(900);
await shot('shelf');
const item = await project(`s => s.shelf.items[${slot}].hit.position`);
await page.mouse.move(item[0], item[1], { steps: 6 });
await wait(300);
await page.mouse.click(item[0], item[1]);
await wait(2600);
await shot('card');
await page.keyboard.press('Escape');
await wait(600);

await page.evaluate(() => { window.studio.director.go(window.studio.SHOTS.desk, 0.4); });
await wait(1000);
await shot('desk');
const scr = await project(`s => s.monitor.center`);
await page.mouse.click(scr[0], scr[1]);
await wait(1100);
await shot('fly-mid');
await wait(650);
await shot('fly-late');
await page.waitForFunction(() => window.studio.mode === 'screen', null, { timeout: 8000 });
await wait(400);
await shot('fly-end');
const arrival = await page.evaluate(() => window.studio.arrival);
const fpsInside = await fps();
await page.keyboard.press('Escape');
await wait(2800);
await shot('back');
const back = await mode();

console.log(JSON.stringify({ viewport: `${width}x${height}`, fpsWide, fpsInside, modeAfterEscape: back, arrival,
  externalHosts: [...hosts], errors }, null, 2));
await browser.close();
server.kill();
process.exit(errors.length ? 1 : 0);
