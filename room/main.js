// Entry point for the room. Loads the glTF, the baked light for the chosen state and the content,
// then runs the visit: drifting camera, cards for the shelf and the bookcase, and the flight into a screen:
// the monitor (the website) or the laptop (the same website, open at the teaching hub).
//
// URL controls:  ?t=<seconds> freezes time   ?view=wide|desk|shelf|case|screen|laptop   ?light=<state>
//                ?open=<piece id> flies into a screen with that piece open (the built pages link here)
//                ?drafts shows entries marked "draft": true in content/projects.json (for checking, never linked)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { U } from './glsl.js';
import { bakedMaterial, glowMaterial } from './materials.js';
import { buildSkyline } from './skyline.js';
import { buildGlass, buildDust, buildHalo } from './fx.js';
import { SHOTS, objectShot, Director, ease } from './shots.js';
import { Shelf } from './shelf.js';
import { Bookcase } from './bookcase.js';
import { Labels } from './labels.js';
import { Monitor, T_ON } from './screen.js';
import { siteAddress, KINDS } from '../os/lib/pieces.js';

const q = new URLSearchParams(location.search);
const FROZEN = q.has('t') ? Number(q.get('t')) : null;
const LIGHT = (q.get('light') || 'dusk').replace(/[^a-z0-9-]/gi, '');
const VIEW = q.get('view');
const OPEN = q.get('open');
const DRAFTS = q.has('drafts');
const LAYERS = ['sky', 'sun', 'lamp', 'screen'];
const FOV_SCREEN = 34;
const $ = id => document.getElementById(id);
// Reduced motion: no drift, no parallax, and every camera move is a cut behind a short fade.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// If the room cannot start (no WebGL 2, a file of the room fails to load), show one calm line and
// the link to the plain page. The returned promise never settles, so the rest of this module stops there.
function fallback(err) {
  console.warn('The room could not start:', err);
  $('fallback').hidden = false;
  return new Promise(() => {});
}

// ------------------------------------------------------------------ renderer
const canvas = $('room');
let renderer;
try {
  if (!window.WebGL2RenderingContext) throw new Error('WebGL 2 is not available');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
} catch (err) { await fallback(err); }
renderer.setClearColor(0x000000, 0);
renderer.autoClear = false;
const MAX_RATIO = Math.min(window.devicePixelRatio || 1, 2);
let ratio = MAX_RATIO;
renderer.setPixelRatio(ratio);

const scene = new THREE.Scene();          // the room
const outside = new THREE.Scene();        // sky and city, drawn first with their own depth range
const camera = new THREE.PerspectiveCamera(39, 1, 0.05, 60);
const farCamera = new THREE.PerspectiveCamera(39, 1, 40, 40000);
const director = new Director(camera);

// ------------------------------------------------------------------ loading
const getJSON = url => fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
const exr = new EXRLoader();
const loadMap = url => exr.loadAsync(url).then(t => {
  t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
});

const lightDir = `room/light/${LIGHT}/`;
// One uniform per atlas and layer, shared by every material of that atlas. A map can then arrive
// late: the room shows with sky and sun light, the lamp and the screen light follow.
const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
blank.needsUpdate = true;
const maps = { shell: {}, props: {} };
for (const a in maps) for (const l of LAYERS) maps[a][l] = { value: blank };
const loadLayer = l => Promise.all(Object.keys(maps).map(a => loadMap(`${lightDir}${a}-${l}.exr`).then(t => { maps[a][l].value = t; })));
// The name and the headline go up as soon as profile.json is here, before the room has loaded (#ui sits above the veil).
const profileReady = getJSON('content/profile.json');
profileReady.then(p => {
  $('name').textContent = p.name || '';
  $('focus').textContent = p.headline || '';
  if (p.name) document.title = p.name + ' · Studio';
}).catch(() => { /* fallback() below shows the reason */ });
const [gltf, light, probes, content] = await Promise.all([
  new GLTFLoader().loadAsync('room/room.glb'),
  getJSON(lightDir + 'light.json'), getJSON(lightDir + 'probes.json'),
  getJSON('content/projects.json'), profileReady,
  ...(FROZEN === null ? ['sky', 'sun'] : LAYERS).map(loadLayer),     // with ?t= everything loads first, so pictures repeat
]).catch(fallback);

// ------------------------------------------------------------------ light state
for (const [k, name] of [['zenith', 'uZenith'], ['high', 'uHigh'], ['mid', 'uMid'], ['low', 'uLow'], ['horizon', 'uHorizon'], ['haze', 'uHaze']])
  U[name].value.fromArray(light.sky[k]);
U.uSunDir.value.fromArray(light.sunDir).normalize();
U.uLampColor.value.fromArray(light.lampColor);
U.uExposure.value = light.exposure ?? 1;
const gain = l => new THREE.Vector3().fromArray(light.gain[l]).multiplyScalar(light.interior ?? 1);
U.gSky.value.copy(gain('sky')); U.gSun.value.copy(gain('sun'));
const screenGain = gain('screen'), lampGain = gain('lamp'), lampColor = new THREE.Vector3().fromArray(light.lampColor);
// scene time at which the lamp and screen light maps arrived
let lampAt = FROZEN === null ? Infinity : -10, screenAt = FROZEN === null ? Infinity : -10;

// ------------------------------------------------------------------ scene
const room = gltf.scene;
scene.add(room);
room.updateMatrixWorld(true);
const slots = {}, rows = {}, named = {};
room.traverse(o => { named[o.name] = o; });
// entries marked as drafts show only with ?drafts, and the site on the screens is told the same
const shown = (content.projects || []).filter(p => !p.draft || DRAFTS);
const site = 'os/index.html' + (DRAFTS ? '?drafts' : '');
// ?open=<id>: the site starts at that piece, and the camera flies in once the room is up.
// A training opens on the laptop, everything else on the monitor.
const openAt = OPEN ? siteAddress(shown.find(p => p.id === OPEN)) : '';
const onLaptop = openAt.startsWith('teaching/') && !!named['laptop-screen'];
const monitor = new Monitor({ head: named['monitor-head'], screen: named['monitor-screen'], layer: $('os-layer'), title: 'Website',
  src: site + (openAt && !onLaptop ? '#' + openAt : '') });
const laptop = named['laptop-screen'] ? new Monitor({ head: named['laptop-lid'], screen: named['laptop-screen'], layer: $('hub-layer'),
  title: 'Teaching hub', hinge: true, src: site + '#' + (onLaptop ? openAt : 'teaching') }) : null;
const screens = [monitor, laptop].filter(Boolean);
room.traverse(o => {
  if (/^shelf-\d+$/.test(o.name)) slots[o.name] = o;
  if (/^case-\d+$/.test(o.name)) rows[o.name] = o;
  if (!o.isMesh) return;
  const kind = o.material.userData?.kind;
  if (kind === 'emit') o.material = glowMaterial();
  else if (kind !== 'glass' && kind !== 'screen' && !screens.some(s => s.mesh === o))
    o.material = bakedMaterial(o.material, o.userData.atlas || 'props', maps, /^(shelf|case)-/.test(o.name) ? 1 : 0, o.name === 'monitor-head' ? monitor.flat : null);
});
const lampPos = named['lamp-globe'].getWorldPosition(new THREE.Vector3());
U.uLampPos.value.copy(lampPos);
named['glass'].visible = false;
buildGlass(named['glass'], scene);
buildDust(scene, lampPos);
buildHalo(scene, lampPos);
buildSkyline(outside);

const shelf = new Shelf(scene, slots, probes, shown.filter(p => /^shelf-/.test(p.object?.slot || '')));
const bookcase = new Bookcase(scene, rows, probes, shown);
const holders = [shelf, bookcase];
// the laptop is small: a box around its lid and base makes it easy to select
let laptopHit = null;
if (laptop) {
  const bb = new THREE.Box3().setFromObject(named['laptop-lid']).union(new THREE.Box3().setFromObject(named['laptop'])).expandByScalar(0.03);
  laptopHit = new THREE.Mesh(new THREE.BoxGeometry(...bb.getSize(new THREE.Vector3()).toArray()));
  bb.getCenter(laptopHit.position); laptopHit.visible = false; laptopHit.updateMatrixWorld();
  scene.add(laptopHit);
}

// ------------------------------------------------------------------ page text (all from content/)
// the hint names what the shot shows; on phones the narrow shot shows only the desk
const onShelf = shelf.items.length, inCase = bookcase.hits.length;
const hintParts = [laptop ? 'a screen' : 'the screen',
  onShelf > 1 ? 'a project on the shelf' : onShelf === 1 ? 'the project on the shelf' : '',
  inCase ? 'anything in the bookcase' : ''].filter(Boolean);
const hintWide = 'Select ' + (hintParts.length > 1 ? hintParts.slice(0, -1).join(', ') + ' or ' + hintParts.at(-1) : hintParts[0]) + '.';
const setHint = () => { $('hint').textContent = innerWidth < 700 ? (laptop ? 'Select a screen.' : 'Select the screen.') : hintWide; };
setHint();

// ------------------------------------------------------------------ size
const narrow = () => innerWidth < 700;
const home = () => (narrow() ? SHOTS.narrow : SHOTS.wide);
function fit() {
  const W = innerWidth, H = innerHeight;
  renderer.setSize(W, H);
  camera.aspect = farCamera.aspect = W / H;
  camera.updateProjectionMatrix();
  for (const s of screens) s.resize(W, H);
  const dust = scene.getObjectByName('dust');
  dust.material.uniforms.uScale.value = H * ratio / 1080 * 2.2;
  if (mode === 'screen') director.jump(active.pose(FOV_SCREEN));
}

// ------------------------------------------------------------------ the visit
let mode = 'room';              // room | card | flying | screen
let current = null;             // shelf or bookcase item whose card is open
let active = monitor;           // the screen the camera is in, or flying to
let lastShot = home();
const card = $('card'), leaveBtn = $('leave'), ui = $('ui');
// name tags under the shelf (room/labels.js); a tag opens the same card as the object
const tagLayer = document.createElement('div');
tagLayer.id = 'tags';
ui.append(tagLayer);
const labels = new Labels(tagLayer, shelf, item => { if (mode === 'room') openCard(item); });

// While the camera flies or the desktop has the window, the room's own controls leave the tab order.
function setMode(m) { mode = m; document.body.dataset.mode = m; ui.inert = (m === 'screen' || m === 'flying'); }

// The link to the site inside each screen (os/shell.js). Three messages, see room/README.md.
const tell = (msg, s = monitor) => { try { s.frame.contentWindow?.postMessage(msg, location.origin); } catch { /* page not there yet */ } };
const tellInside = () => { for (const s of screens) tell({ type: 'studio:inside', inside: mode === 'screen' && s === active }, s); };

// With reduced motion every camera move is a cut: the veil closes for a moment, the camera jumps, the veil opens.
const pause = ms => new Promise(r => setTimeout(r, ms));
async function cut(change) {
  document.body.classList.add('calm', 'cut');
  await pause(240);
  change();
  if (mode !== 'screen') { director.update(0, time); draw(); }
  await new Promise(r => requestAnimationFrame(r));
  document.body.classList.remove('cut');
}
const travel = (shot, seconds, fn) => (reduced.matches ? cut(() => director.jump(shot)) : director.go(shot, seconds, fn));
const deskShot = () => (narrow() ? SHOTS.narrow : SHOTS.desk);

async function flyIn(screen = monitor) {
  if (mode !== 'room') return;
  active = screen;
  setMode('flying');
  if (reduced.matches) { await cut(arrive); return; }
  await director.go(active.pose(FOV_SCREEN), screen === monitor ? 2.7 : 2.3, ease.land);
  arrive();
}
function arrive() {
  director.jump(active.pose(FOV_SCREEN));
  director.update(0, 0);
  U.uFly.value = 1;
  draw();
  // how far the 3D-placed page is from the window rectangle at the moment of hand-over (should be ~0 px)
  const r = active.frame.getBoundingClientRect();
  window.studio.arrival = { left: r.left, top: r.top, right: r.right - innerWidth, bottom: r.bottom - innerHeight };
  active.enter();
  canvas.style.visibility = 'hidden';
  canvas.style.opacity = '';
  setMode('screen');
  leaveBtn.hidden = false;
  tellInside();
}
async function flyOut() {
  if (mode !== 'screen') return;
  const leave = () => { active.leave(); canvas.style.visibility = ''; };
  leaveBtn.hidden = true;
  if (!reduced.matches) leave();
  setMode('flying');
  tellInside();
  // back out past the desk, then on to the whole room, so the shelf is in view and in reach again
  if (reduced.matches) await cut(() => { leave(); director.jump(home()); });
  else if (narrow()) await director.go(SHOTS.narrow, 2.3, ease.inOut);
  else { await director.go(SHOTS.desk, 1.5, ease.inOut); await director.go(home(), 1.8, ease.inOut); }
  lastShot = home();
  setMode('room');
  // a keyboard visitor lands on the way back in
  if (document.activeElement === document.body || document.activeElement === active.frame) keyDesk.focus({ preventScroll: true });
}

function openCard(item) {
  const p = item.project;
  current = item; for (const h of holders) h.hold(item);
  $('card-code').textContent = p.code || KINDS[p.kind]?.label || '';
  $('card-title').textContent = p.title || '';
  const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
  const L = p.library || {};
  const facts = p.kind === 'library' ? [['Topic', L.topic], ['Format', cap(L.format)], ['Level', cap(L.level)], ['Year', p.year]]
    : p.kind === 'life' ? [['Year', p.year]]
    : [['Role', p.role], ['Year', p.year], ['Type', p.type], ['Stack', (p.stack || []).join(', ')]];
  const rows = facts.filter(r => r[1]);
  $('card-grid').replaceChildren(...rows.map(([k, v]) => {
    const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = k; dd.textContent = v; d.append(dt, dd); return d;
  }));
  $('card-summary').textContent = p.summary || '';
  const link = $('card-link');
  const addr = p.kind === 'life' ? '' : siteAddress(p);
  link.hidden = !addr; if (addr) link.href = site + '#' + addr;
  link.textContent = p.kind === 'library' ? 'Open in the library' : 'Open case';
  card.hidden = false;
  requestAnimationFrame(() => card.classList.add('open'));
  setMode('card');
  travel(objectShot(item.focus || item.base), 1.7, ease.inOut);
}
function closeCard(stay) {
  if (mode !== 'card') return;
  const back = stay !== true && card.contains(document.activeElement) ? current.key : null;
  card.classList.remove('open');
  setTimeout(() => { if (mode !== 'card') card.hidden = true; }, 350);
  current = null; for (const h of holders) h.hold(null);
  setMode('room');
  if (stay !== true) travel(lastShot, 1.7, ease.inOut);
  back?.focus({ preventScroll: true });          // the keyboard goes back to the button that opened the card
}
// Open the card of a shelf object, from a click on the canvas or from its button.
function choose(item) {
  if (mode === 'card') { if (item === current) return; for (const x of holders) x.hold(null); current = null; mode = 'room'; }
  if (mode === 'room') openCard(item);
}
// "Open case" on the shelf card: close the card, open the project on the desktop, fly into the screen.
// The camera goes to the desk first: the straight line from the shelf to the monitor runs through the plant.
async function openCase(e) {
  if (mode !== 'card' || !current || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  const [app, ...arg] = siteAddress(current.project).split('/');
  tell({ type: 'studio:open', app, arg: arg.join('/') });
  closeCard(true);
  if (!reduced.matches) await director.go(deskShot(), 1.5, ease.inOut);
  flyIn();      // does nothing if the visitor has started something else in the meantime
}
// "Open the desktop" from the keyboard. From a card it takes the same detour past the plant as "Open case".
async function toDesktop() {
  if (mode === 'card') { closeCard(true); if (!reduced.matches) await director.go(deskShot(), 1.5, ease.inOut); }
  flyIn();
}

// ------------------------------------------------------------------ keyboard
// Real buttons for what the canvas does on click: quiet until they have the focus (room.css, #keys).
// The labels of the shelf buttons are the project titles from content/projects.json.
const keys = $('keys');
const keyButton = (text, fn) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = text; b.addEventListener('click', fn); keys.append(b); return b;
};
const keyDesk = keyButton('Open the desktop', toDesktop);
if (laptop) keyButton('Open the teaching hub', async () => {
  if (mode === 'card') { closeCard(true); if (!reduced.matches) await director.go(deskShot(), 1.5, ease.inOut); }
  flyIn(laptop);
});
// the shelf's projects, then what can be selected in the bookcase (library books and life objects, never the plain books)
for (const item of [...shelf.items, ...bookcase.items.filter(i => !i.plain)]) {
  item.key = keyButton(item.project.title || item.project.id, () => {
    choose(item);
    if (current === item) ($('card-link').hidden ? $('card-close') : $('card-link')).focus({ preventScroll: true });
  });
}

// ------------------------------------------------------------------ input
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
function pick(e) {
  ptr.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hit = ray.intersectObjects([monitor.mesh, ...(laptop ? [laptop.mesh, laptopHit] : []), ...shelf.hits, ...bookcase.hits], false)[0];
  if (!hit) return null;
  return hit.object === monitor.mesh ? 'screen' : laptop && (hit.object === laptop.mesh || hit.object === laptopHit) ? 'laptop' : hit.object.userData.item;
}
addEventListener('pointermove', e => {
  director.mouse.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
  if (mode !== 'room' && mode !== 'card') return;
  const h = e.target === canvas ? pick(e) : labels.itemOf(e.target);
  for (const x of holders) x.hover(h && typeof h === 'object' ? h : null);
  canvas.style.cursor = h ? 'pointer' : '';
});
canvas.addEventListener('click', e => {
  const h = pick(e);
  if (mode === 'card') {
    if (h && typeof h === 'object' && h !== current) choose(h);
    else closeCard();
    return;
  }
  if (mode !== 'room') return;
  if (h === 'screen') flyIn(monitor);
  else if (h === 'laptop') flyIn(laptop);
  else if (h) { openCard(h); }
});
// Escape here means the focus is in the room page: on a card, or tabbed out of the desktop.
// Inside the screen with a window open, the keyboard goes back to the desktop instead of leaving.
const openWindows = () => { try { return Number(active.frame.contentDocument.documentElement.dataset.windows) || 0; } catch { return 0; } };
const onKey = e => {
  if (e.key !== 'Escape') return;
  if (mode === 'card') closeCard();
  else if (mode === 'screen') { if (openWindows()) active.frame.focus(); else flyOut(); }
};
addEventListener('keydown', onKey);
// Inside the screen the desktop has the keyboard. It closes its own windows with Escape and asks to leave when none is open.
addEventListener('message', e => {
  if (!screens.some(s => e.source === s.frame.contentWindow) || e.origin !== location.origin) return;
  if (e.data && e.data.type === 'studio:leave') flyOut();
});
for (const s of screens) s.frame.addEventListener('load', tellInside);
leaveBtn.addEventListener('click', flyOut);
// Inside the screen the tab loop is the desktop, then 'Back to the room', then the desktop again.
leaveBtn.addEventListener('keydown', e => {
  if (e.key === 'Tab' && !e.shiftKey && mode === 'screen') { e.preventDefault(); active.frame.focus(); }
});
// The shelf card is a small dialog: Tab stays between 'Open case' and 'Close' while it is open.
card.addEventListener('keydown', e => {
  if (e.key !== 'Tab' || mode !== 'card') return;
  const stops = [$('card-close'), $('card-link')].filter(el => !el.hidden);
  const i = stops.indexOf(document.activeElement);
  e.preventDefault();
  stops[(i + (e.shiftKey ? stops.length - 1 : 1)) % stops.length].focus({ preventScroll: true });
});
$('card-close').addEventListener('click', closeCard);
$('card-link').addEventListener('click', openCase);
addEventListener('resize', () => { fit(); setHint(); });

// ------------------------------------------------------------------ frame loop
const clock = new THREE.Clock();
let time = 0, slow = 0, quick = 0;

function draw() {
  farCamera.position.copy(camera.position); farCamera.quaternion.copy(camera.quaternion);
  if (farCamera.fov !== camera.fov) { farCamera.fov = camera.fov; }
  farCamera.updateProjectionMatrix(); farCamera.updateMatrixWorld();
  renderer.clear();
  renderer.render(outside, farCamera);
  renderer.clearDepth();
  renderer.render(scene, camera);
  for (const s of screens) s.render(camera);
}

function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (mode === 'screen') return;                   // the page has the window: nothing to draw
  time = FROZEN ?? time + dt;
  U.uTime.value = time;
  // the lamp warms up when its light has loaded, the monitor switches on at T_ON or when its light is there
  const lk = Math.min(1, Math.max(0, (time - lampAt) / 0.9)), lampOn = lk * lk * (3 - 2 * lk);
  U.gLamp.value.copy(lampGain).multiplyScalar(lampOn);
  U.uLampColor.value.copy(lampColor).multiplyScalar(lampOn);
  const on = time - Math.max(0, screenAt + 0.4 - T_ON);
  const power = monitor.power(on);
  laptop?.power(on - 0.45);       // the laptop wakes a moment after the monitor
  U.gScreen.value.copy(screenGain).multiplyScalar(power);
  director.calm = reduced.matches;
  director.update(dt, time);
  // light on the screen surface and overlays fade as the camera closes in
  U.uFly.value = mode === 'flying' && director.to?.free === 0 ? director.progress : (mode === 'flying' ? 1 - director.progress : 0);
  if (mode === 'flying' && !active.exact && director.to?.free === 0) canvas.style.opacity = String(1 - Math.max(0, (director.progress - 0.8) / 0.2));
  shelf.update(dt);
  bookcase.update(dt);
  labels.update(camera, mode);
  draw();
  // lower the internal resolution when frames run long, raise it again when there is room
  if (dt > 0.0195) slow++; else slow = Math.max(0, slow - 1);
  if (dt < 0.0135) quick++; else quick = 0;
  if (slow > 45 && ratio > 0.6) { ratio = Math.max(0.6, ratio * 0.85); renderer.setPixelRatio(ratio); fit(); slow = 0; }
  if (quick > 600 && ratio < MAX_RATIO) { ratio = Math.min(MAX_RATIO, ratio * 1.1); renderer.setPixelRatio(ratio); fit(); quick = 0; }
}

// for tools/visit.mjs and for debugging in the console
window.studio = { director, monitor, laptop, shelf, bookcase, camera, scene, maps, SHOTS, U, renderer, flyIn, flyOut, get mode() { return mode; } };

// ------------------------------------------------------------------ start
fit();
const start = VIEW && SHOTS[VIEW] ? SHOTS[VIEW] : home();
lastShot = start;
director.jump(start);
director.calm = reduced.matches;
director.opening = start === SHOTS.wide;
setMode('room');
director.update(0, FROZEN ?? 0);
frame();
document.body.classList.add('ready');
if (VIEW === 'screen' || (VIEW === 'laptop' && laptop)) { time = FROZEN ?? 10; monitor.power(time); laptop?.power(time); active = VIEW === 'laptop' ? laptop : monitor; arrive(); }
// a shared link to one piece: show the room for a moment, then go to the desk and into the screen
else if (openAt) setTimeout(async () => {
  if (mode !== 'room') return;
  await director.go(narrow() ? SHOTS.narrow : SHOTS.desk, 1.6, ease.inOut);
  flyIn(onLaptop ? laptop : monitor);
}, FROZEN === null ? 1400 : 300);
renderer.setAnimationLoop(frame);
if (FROZEN === null) {
  loadLayer('lamp').then(() => { lampAt = time + 0.15; return loadLayer('screen'); })
    .then(() => { screenAt = time; }).catch(e => console.error(e));
}


