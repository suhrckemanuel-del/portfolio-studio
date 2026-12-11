// Entry point for the room. Loads the glTF, the baked light for the chosen state and the content,
// then runs the visit: drifting camera, shelf cards, and the flight into the monitor.
//
// URL controls:  ?t=<seconds> freezes time   ?view=wide|desk|shelf|screen   ?light=<state>
//                ?open=<piece id> flies into the screen with that piece open (the built pages link here)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { U } from './glsl.js';
import { bakedMaterial, glowMaterial } from './materials.js';
import { buildSkyline } from './skyline.js';
import { buildGlass, buildDust, buildHalo } from './fx.js';
import { SHOTS, objectShot, Director, ease } from './shots.js';
import { Shelf } from './shelf.js';
import { Labels, countWord } from './labels.js';
import { Monitor, T_ON } from './screen.js';
import { siteAddress } from '../os/lib/pieces.js';

const q = new URLSearchParams(location.search);
const FROZEN = q.has('t') ? Number(q.get('t')) : null;
const LIGHT = (q.get('light') || 'dusk').replace(/[^a-z0-9-]/gi, '');
const VIEW = q.get('view');
const OPEN = q.get('open');
const LAYERS = ['sky', 'sun', 'lamp', 'screen'];
const FOV_SCREEN = 34;
const $ = id => document.getElementById(id);

// ------------------------------------------------------------------ renderer
const canvas = $('room');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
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
const [gltf, light, probes, content, profile] = await Promise.all([
  new GLTFLoader().loadAsync('room/room.glb'),
  getJSON(lightDir + 'light.json'), getJSON(lightDir + 'probes.json'),
  getJSON('content/projects.json'), getJSON('content/profile.json'),
  ...(FROZEN === null ? ['sky', 'sun'] : LAYERS).map(loadLayer),     // with ?t= everything loads first, so pictures repeat
]);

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
// ?open=<id>: the site on the monitor starts at that piece, and the camera flies in once the room is up
const openAt = OPEN ? siteAddress((content.projects || []).find(p => p.id === OPEN)) : '';
const monitor = new Monitor({ head: named['monitor-head'], screen: named['monitor-screen'], layer: $('os-layer'), src: 'os/index.html' + (openAt ? '#' + openAt : '') });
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
$('name').textContent = profile.name || '';
$('focus').textContent = (profile.focus || []).join(' · ');
if (profile.name) document.title = profile.name + ' · Studio';
const onShelf = shelf.items.length;
$('hint').textContent = onShelf > 1 ? `Select the screen or one of the ${countWord(onShelf)} projects on the shelf.`
  : onShelf === 1 ? 'Select the screen or the project on the shelf.' : 'Select the screen.';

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
// name tags under the shelf (room/labels.js); a tag opens the same card as the object
const tagLayer = document.createElement('div');
tagLayer.id = 'tags';
ui.append(tagLayer);
const labels = new Labels(tagLayer, shelf, item => { if (mode === 'room') openCard(item); });

function setMode(m) { mode = m; document.body.dataset.mode = m; }

// The link to the desktop inside the monitor (os/shell.js). Three messages, see room/README.md.
const tell = msg => { try { monitor.frame.contentWindow?.postMessage(msg, location.origin); } catch { /* page not there yet */ } };
const tellInside = () => tell({ type: 'studio:inside', inside: mode === 'screen' });

async function flyIn() {
  if (mode !== 'room') return;
  setMode('flying');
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
  leaveBtn.hidden = true;
  monitor.leave();
  canvas.style.visibility = '';
  setMode('flying');
  tellInside();
  // back out past the desk, then on to the whole room, so the shelf is in view and in reach again
  if (narrow()) await director.go(SHOTS.narrow, 2.3, ease.inOut);
  else { await director.go(SHOTS.desk, 1.5, ease.inOut); await director.go(home(), 1.8, ease.inOut); }
  lastShot = home();
  setMode('room');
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
  const addr = siteAddress(p);
  link.hidden = !addr; if (addr) link.href = 'os/index.html#' + addr;
  card.hidden = false;
  requestAnimationFrame(() => card.classList.add('open'));
  setMode('card');
  director.go(objectShot(item.base), 1.7, ease.inOut);
}
function closeCard(stay) {
  if (mode !== 'card') return;
  card.classList.remove('open');
  setTimeout(() => { if (mode !== 'card') card.hidden = true; }, 350);
  current = null; shelf.hold(null);
  setMode('room');
  if (stay !== true) director.go(lastShot, 1.7, ease.inOut);
}
// "Open case" on the shelf card: close the card, open the project on the desktop, fly into the screen.
// The camera goes to the desk first: the straight line from the shelf to the monitor runs through the plant.
async function openCase(e) {
  if (mode !== 'card' || !current || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  const [app, ...arg] = siteAddress(current.project).split('/');
  tell({ type: 'studio:open', app, arg: arg.join('/') });
  closeCard(true);
  await director.go(narrow() ? SHOTS.narrow : SHOTS.desk, 1.5, ease.inOut);
  flyIn();      // does nothing if the visitor has started something else in the meantime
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
  const h = e.target === canvas ? pick(e) : labels.itemOf(e.target);
  shelf.hover(h && h !== 'screen' ? h : null);
  canvas.style.cursor = h ? 'pointer' : '';
});
canvas.addEventListener('click', e => {
  const h = pick(e);
  if (mode === 'card') {
    if (h && h !== 'screen' && h !== current) { shelf.hold(null); current = null; mode = 'room'; openCard(h); }
    else closeCard();
    return;
  }
  if (mode !== 'room') return;
  if (h === 'screen') flyIn();
  else if (h) { openCard(h); }
});
const onKey = e => { if (e.key === 'Escape') { if (mode === 'card') closeCard(); else if (mode === 'screen') flyOut(); } };
addEventListener('keydown', onKey);
// Inside the screen the desktop has the keyboard. It closes its own windows with Escape and asks to leave when none is open.
addEventListener('message', e => {
  if (e.source !== monitor.frame.contentWindow || e.origin !== location.origin) return;
  if (e.data && e.data.type === 'studio:leave') flyOut();
});
monitor.frame.addEventListener('load', tellInside);
leaveBtn.addEventListener('click', flyOut);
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
  director.update(dt, time);
  // light on the screen surface and overlays fade as the camera closes in
  U.uFly.value = mode === 'flying' && director.to?.free === 0 ? director.progress : (mode === 'flying' ? 1 - director.progress : 0);
  if (mode === 'flying' && !monitor.exact && director.to?.free === 0) canvas.style.opacity = String(1 - Math.max(0, (director.progress - 0.8) / 0.2));
  shelf.update(dt);
  labels.update(camera, mode);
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
director.opening = start === SHOTS.wide;
setMode('room');
director.update(0, FROZEN ?? 0);
frame();
document.body.classList.add('ready');
if (VIEW === 'screen') { time = FROZEN ?? 10; monitor.power(time); arrive(); }
// a shared link to one piece: show the room for a moment, then go to the desk and into the screen
else if (openAt) setTimeout(async () => {
  if (mode !== 'room') return;
  await director.go(narrow() ? SHOTS.narrow : SHOTS.desk, 1.6, ease.inOut);
  flyIn();
}, FROZEN === null ? 1400 : 300);
renderer.setAnimationLoop(frame);
if (FROZEN === null) {
  loadLayer('lamp').then(() => { lampAt = time + 0.15; return loadLayer('screen'); })
    .then(() => { screenAt = time; }).catch(e => console.error(e));
}


