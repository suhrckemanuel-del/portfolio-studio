// Scripted visit for art review: takes the standard set of screenshots in one run.
//   node tools/visit.mjs [--tag r3] [--width 1920 --height 1080] [--slot 2] [--uncapped]
// Saves shots/<tag>-wide, -desk, -shelf, -card, -fly-mid, -fly-late, -fly-end (the site on arrival), -back,
// then the inside of the site: -os-index (scrolled to the work list), -os-cases (the list), -os-case (one case), -os-about, -os-colophon,
// and -os-from-card (a case opened with "Open case" on the shelf card), then -case (the bookcase), -case-card
// (an object's card), -laptop (the teaching hub on arrival in the laptop). --drafts shows draft entries.
// Prints frame rate, console errors, external hosts and how exactly the page met the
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

await page.goto(`http://127.0.0.1:${port}/?t=9${process.argv.includes('--drafts') ? '&drafts' : ''}`, { waitUntil: 'load' });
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

// inside the desktop: the programs
const os = page.frameLocator('#os-layer iframe');
const windows = () => os.locator('#page:not([hidden])').count();   // 1 while a page is open over the index
await os.locator('#work').scrollIntoViewIfNeeded();
await os.locator('#rows .row').nth(1).hover();
await wait(900);
await shot('os-index');
await os.locator('#bar-apps [data-app="cases"]').click();
await wait(500);
await shot('os-cases');
await os.locator('.case-row').first().click();
await wait(600);
await shot('os-case');
await page.keyboard.press('Escape');               // closes the page, stays inside
await wait(200);
const afterFirstEscape = { mode: await mode(), windows: await windows() };
await os.locator('#bar-apps [data-app="about"]').click();
await wait(500);
await shot('os-about');
await os.locator('#bar-apps [data-app="colophon"]').click();
await wait(500);
await shot('os-colophon');
await page.keyboard.press('Escape');               // one page at a time: one Escape back to the index
await wait(200);
const insideIdle = { mode: await mode(), windows: await windows() };

await page.keyboard.press('Escape');               // on the index: leaves to the room
await wait(3800);
await shot('back');
const back = await mode();

// "Open case" on the shelf card: the card closes, the camera flies in, the case is open on arrival
await page.evaluate(() => { window.studio.director.go(window.studio.SHOTS.shelf, 0.4); });
await wait(900);
const item2 = await project(`s => s.shelf.items[${slot}].hit.position`);
await page.mouse.click(item2[0], item2[1]);
await wait(2400);
let fromCard = 'no card opened: at this window size the shelf object is not under the pointer';
if (await mode() === 'card') {
  await page.click('#card-link');
  await wait(2600);
  await shot('card-fly');
  await page.waitForFunction(() => window.studio.mode === 'screen', null, { timeout: 8000 });
  await wait(400);
  await shot('os-from-card');
  fromCard = { arrival: await page.evaluate(() => window.studio.arrival), windows: await windows(),
    address: await page.evaluate(() => document.querySelector('#os-layer iframe').contentWindow.location.hash) };
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await wait(3800);
  fromCard.modeAfterTwoEscapes = await mode();
}

// the bookcase: its shot, one card, then the laptop
await page.evaluate(() => { window.studio.director.go(window.studio.SHOTS.case, 0.4); });
await wait(1200);
await shot('case');
const inCase = await page.evaluate(() => window.studio.bookcase.hits.length);
let caseCard = 'nothing selectable in the bookcase';
if (inCase) {
  const at = await project('s => s.bookcase.hits[0].position');
  await page.mouse.click(at[0], at[1]);
  await wait(2200);
  caseCard = await mode();
  await shot('case-card');
  await page.keyboard.press('Escape');
  await wait(2000);
}
await page.evaluate(() => { window.studio.director.go(window.studio.SHOTS.desk, 0.4); });
await wait(900);
let laptop = 'no laptop';
if (await page.evaluate(() => !!window.studio.laptop)) {
  await page.evaluate(() => window.studio.flyIn(window.studio.laptop));
  await page.waitForFunction(() => window.studio.mode === 'screen', null, { timeout: 8000 });
  await wait(600);
  await shot('laptop');
  laptop = { arrival: await page.evaluate(() => window.studio.arrival),
    address: await page.evaluate(() => document.querySelector('#hub-layer iframe').contentWindow.location.hash) };
  await page.keyboard.press('Escape');               // closes the teaching page, as on the monitor
  await page.keyboard.press('Escape');               // on the index: leaves to the room
  await wait(3800);
  laptop.modeAfterTwoEscapes = await mode();
}

console.log(JSON.stringify({ viewport: `${width}x${height}`, fpsWide, fpsInside, afterFirstEscape, insideIdle, modeAfterEscape: back, arrival, fromCard, inCase, caseCard, laptop,
  externalHosts: [...hosts], errors }, null, 2));
await browser.close();
server.kill();
process.exit(errors.length ? 1 : 0);
