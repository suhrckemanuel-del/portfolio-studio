// Entry point for the room. Loads the glTF, the baked light for the chosen state and the content,
// then runs the visit: drifting camera, shelf cards, and the flight into the monitor.
//
// URL controls:  ?t=<seconds> freezes time   ?view=wide|desk|shelf|screen   ?light=<state>
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { U } from './glsl.js';
import { bakedMaterial, glowMaterial } from './materials.js';
import { buildSkyline } from './skyline.js';
import { buildGlass, buildDust, buildHalo } from './fx.js';
import { SHOTS, objectShot, Director, ease } from './shots.js';
import { Shelf } from './shelf.js';
import { Monitor, T_ON } from './screen.js';

const q = new URLSearchParams(location.search);
const FROZEN = q.has('t') ? Number(q.get('t')) : null;
const LIGHT = (q.get('light') || 'dusk').replace(/[^a-z0-9-]/gi, '');
const VIEW = q.get('view');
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
const slots = {}, named = {};
room.traverse(o => { named[o.name] = o; });
const monitor = new Monitor({ head: named['monitor-head'], screen: named['monitor-screen'], layer: $('os-layer'), src: 'os/index.html' });
room.traverse(o => {
  if (/^shelf-\d+$/.test(o.name)) slots[o.name] = o;
  if (!o.isMesh) return;
  const kind = o.material.userData?.kind;
  if (kind === 'emit') o.material = glowMaterial();
  else if (kind !== 'glass' && kind !== 'screen' && o !== monitor.mesh)
    o.material = bakedMaterial(o.material, o.userData.atlas || 'props', maps, o.name.startsWith('shelf') ? 1 : 0, o.name === 'monitor-head' ? monitor.flat : null);
});
const lampPos = named['lamp-globe'].getWorldPosition(new THREE.Vector3());
U.uLampPos.value.copy(lampPos);
named['glass'].visible = false;
buildGlass(named['glass'], scene);
buildDust(scene, lampPos);
buildHalo(scene, lampPos);
buildSkyline(outside);

const projects = content.projects || [];
const shelf = new Shelf(scene, slots, probes, projects);

// ------------------------------------------------------------------ page text (all from content/)
// name and headline are set above, as soon as profile.json arrives

// ------------------------------------------------------------------ size
const narrow = () => innerWidth < 700;
const home = () => (narrow() ? SHOTS.narrow : SHOTS.wide);
function fit() {
  const W = innerWidth, H = innerHeight;
  renderer.setSize(W, H);
  camera.aspect = farCamera.aspect = W / H;
  camera.updateProjectionMatrix();
  monitor.resize(W, H);
  const dust = scene.getObjectByName('dust');
  dust.material.uniforms.uScale.value = H * ratio / 1080 * 2.2;
  if (mode === 'screen') director.jump(monitor.pose(FOV_SCREEN));
}

// ------------------------------------------------------------------ the visit
let mode = 'room';              // room | card | flying | screen
let current = null;             // shelf item whose card is open
let lastShot = home();
const card = $('card'), leaveBtn = $('leave'), ui = $('ui');

// While the camera flies or the desktop has the window, the room's own controls leave the tab order.
function setMode(m) { mode = m; document.body.dataset.mode = m; ui.inert = (m === 'screen' || m === 'flying'); }

// The link to the desktop inside the monitor (os/shell.js). Three messages, see room/README.md.
const tell = msg => { try { monitor.frame.contentWindow?.postMessage(msg, location.origin); } catch { /* page not there yet */ } };
const tellInside = () => tell({ type: 'studio:inside', inside: mode === 'screen' });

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

async function flyIn() {
  if (mode !== 'room') return;
  setMode('flying');
  if (reduced.matches) { await cut(arrive); return; }
  await director.go(monitor.pose(FOV_SCREEN), 2.7, ease.land);
  arrive();
}
function arrive() {
  director.jump(monitor.pose(FOV_SCREEN));
  director.update(0, 0);
  U.uFly.value = 1;
  draw();
  // how far the 3D-placed page is from the window rectangle at the moment of hand-over (should be ~0 px)
  const r = monitor.frame.getBoundingClientRect();
  window.studio.arrival = { left: r.left, top: r.top, right: r.right - innerWidth, bottom: r.bottom - innerHeight };
  monitor.enter();
  canvas.style.visibility = 'hidden';
  canvas.style.opacity = '';
  setMode('screen');
  leaveBtn.hidden = false;
  tellInside();
}
async function flyOut() {
  if (mode !== 'screen') return;
  const back = deskShot();
  const leave = () => { monitor.leave(); canvas.style.visibility = ''; };
  leaveBtn.hidden = true;
  if (!reduced.matches) leave();
  setMode('flying');
  tellInside();
  if (reduced.matches) await cut(() => { leave(); director.jump(back); });
  else await director.go(back, 2.3, ease.inOut);
  lastShot = back;
  setMode('room');
  // a keyboard visitor lands on the way back in
  if (document.activeElement === document.body || document.activeElement === monitor.frame) keyDesk.focus({ preventScroll: true });
}

function openCard(item) {
  const p = item.project;
  current = item; shelf.hold(item);
  $('card-code').textContent = p.code || '';
  $('card-title').textContent = p.title || '';
  const rows = [['Role', p.role], ['Year', p.year], ['Type', p.type], ['Stack', (p.stack || []).join(', ')]].filter(r => r[1]);
  $('card-grid').replaceChildren(...rows.map(([k, v]) => {
    const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = k; dd.textContent = v; d.append(dt, dd); return d;
  }));
  $('card-summary').textContent = p.summary || '';
  const link = $('card-link');
  link.hidden = !p.caseStudy; if (p.caseStudy) link.href = 'os/index.html#cases/' + encodeURIComponent(p.id);
  card.hidden = false;
  requestAnimationFrame(() => card.classList.add('open'));
  setMode('card');
  travel(objectShot(item.base), 1.7, ease.inOut);
}
function closeCard(stay) {
  if (mode !== 'card') return;
  const back = stay !== true && card.contains(document.activeElement) ? current.key : null;
  card.classList.remove('open');
  setTimeout(() => { if (mode !== 'card') card.hidden = true; }, 350);
  current = null; shelf.hold(null);
  setMode('room');
  if (stay !== true) travel(lastShot, 1.7, ease.inOut);
  back?.focus({ preventScroll: true });          // the keyboard goes back to the button that opened the card
}
// Open the card of a shelf object, from a click on the canvas or from its button.
function choose(item) {
  if (mode === 'card') { if (item === current) return; shelf.hold(null); current = null; mode = 'room'; }
  if (mode === 'room') openCard(item);
}
// "Open case" on the shelf card: close the card, open the project on the desktop, fly into the screen.
// The camera goes to the desk first: the straight line from the shelf to the monitor runs through the plant.
async function openCase(e) {
  if (mode !== 'card' || !current || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  tell({ type: 'studio:open', app: 'cases', arg: current.project.id });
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
for (const item of shelf.items) {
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
  const hit = ray.intersectObjects([monitor.mesh, ...shelf.hits], false)[0];
  if (!hit) return null;
  return hit.object === monitor.mesh ? 'screen' : hit.object.userData.item;
}
addEventListener('pointermove', e => {
  director.mouse.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
  if (mode !== 'room' && mode !== 'card') return;
  const h = e.target === canvas ? pick(e) : null;
  shelf.hover(h && h !== 'screen' ? h : null);
  canvas.style.cursor = h ? 'pointer' : '';
});
canvas.addEventListener('click', e => {
  const h = pick(e);
  if (mode === 'card') {
    if (h && h !== 'screen' && h !== current) choose(h);
    else closeCard();
    return;
  }
  if (mode !== 'room') return;
  if (h === 'screen') flyIn();
  else if (h) { openCard(h); }
});
// Escape here means the focus is in the room page: on a card, or tabbed out of the desktop.
// Inside the screen with a window open, the keyboard goes back to the desktop instead of leaving.
const openWindows = () => { try { return Number(monitor.frame.contentDocument.documentElement.dataset.windows) || 0; } catch { return 0; } };
const onKey = e => {
  if (e.key !== 'Escape') return;
  if (mode === 'card') closeCard();
  else if (mode === 'screen') { if (openWindows()) monitor.frame.focus(); else flyOut(); }
};
addEventListener('keydown', onKey);
// Inside the screen the desktop has the keyboard. It closes its own windows with Escape and asks to leave when none is open.
addEventListener('message', e => {
  if (e.source !== monitor.frame.contentWindow || e.origin !== location.origin) return;
  if (e.data && e.data.type === 'studio:leave') flyOut();
});
monitor.frame.addEventListener('load', tellInside);
leaveBtn.addEventListener('click', flyOut);
// Inside the screen the tab loop is the desktop, then 'Back to the room', then the desktop again.
leaveBtn.addEventListener('keydown', e => {
  if (e.key === 'Tab' && !e.shiftKey && mode === 'screen') { e.preventDefault(); monitor.frame.focus(); }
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
addEventListener('resize', fit);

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
  monitor.render(camera);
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
  const power = monitor.power(time - Math.max(0, screenAt + 0.4 - T_ON));
  U.gScreen.value.copy(screenGain).multiplyScalar(power);
  director.calm = reduced.matches;
  director.update(dt, time);
  // light on the screen surface and overlays fade as the camera closes in
  U.uFly.value = mode === 'flying' && director.to?.free === 0 ? director.progress : (mode === 'flying' ? 1 - director.progress : 0);
  if (mode === 'flying' && !monitor.exact && director.to?.free === 0) canvas.style.opacity = String(1 - Math.max(0, (director.progress - 0.8) / 0.2));
  shelf.update(dt);
  draw();
  // lower the internal resolution when frames run long, raise it again when there is room
  if (dt > 0.0195) slow++; else slow = Math.max(0, slow - 1);
  if (dt < 0.0135) quick++; else quick = 0;
  if (slow > 45 && ratio > 0.6) { ratio = Math.max(0.6, ratio * 0.85); renderer.setPixelRatio(ratio); fit(); slow = 0; }
  if (quick > 600 && ratio < MAX_RATIO) { ratio = Math.min(MAX_RATIO, ratio * 1.1); renderer.setPixelRatio(ratio); fit(); quick = 0; }
}

// for tools/visit.mjs and for debugging in the console
window.studio = { director, monitor, shelf, camera, scene, maps, SHOTS, U, renderer, flyIn, flyOut, get mode() { return mode; } };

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
{ const hint = $('hint'); if (hint.dataset.ready) hint.textContent = hint.dataset.ready; }
if (VIEW === 'screen') { time = FROZEN ?? 10; monitor.power(time); arrive(); }
renderer.setAnimationLoop(frame);
if (FROZEN === null) {
  loadLayer('lamp').then(() => { lampAt = time + 0.15; return loadLayer('screen'); })
    .then(() => { screenAt = time; }).catch(e => console.error(e));
}


