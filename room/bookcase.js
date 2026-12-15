// The bookcase on the right wall: the library as books, and life beyond work as objects.
//
// Rows are the glTF empties case-1 (top) to case-5 (bottom), each at the middle of a compartment floor,
// with its free width in userData.width. Content decides what stands there (content/projects.json):
//   kind "library"  one book each, coloured by topic, in the eye-level rows first. Select it for its card.
//   kind "life"     one object each, from the kit below, in the row named by object.slot (case-1 to case-5).
// Plain books with no title fill the rest, so the case looks lived in. They are decoration, never content,
// and cannot be selected. Everything is lit by the baked light at its row (probes.json), like the shelf.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U } from './glsl.js';
import { probeMaterial } from './shelf.js';

const ORANGE = [0.70, 0.22, 0.05], BLUE = [0.06, 0.18, 0.62], GRAPHITE = [0.045, 0.047, 0.055];
const PAPER = [0.56, 0.53, 0.47], CREAM = [0.62, 0.58, 0.50], GREEN = [0.04, 0.20, 0.09];
// library books by topic: the shelf's two colours first, then quieter ones
const TOPIC = [ORANGE, BLUE, [0.58, 0.50, 0.36], [0.10, 0.30, 0.30], [0.42, 0.10, 0.08]];
// plain books: muted, so the library's books stand out
const PLAIN = [[0.16, 0.15, 0.13], [0.30, 0.28, 0.24], [0.05, 0.05, 0.06], [0.20, 0.08, 0.04], [0.05, 0.07, 0.14], [0.11, 0.12, 0.09], [0.09, 0.06, 0.05], [0.24, 0.22, 0.19]];
const FRONT = 0.14;        // the books' spines stand this far in front of the row's empty (the board edge is at 0.15)
const ORDER = ['case-2', 'case-3', 'case-4', 'case-1', 'case-5'];   // where library books go first: eye level
const FILL = { 'case-1': 0.55, 'case-2': 0.62, 'case-3': 0.58, 'case-4': 0.66, 'case-5': 0.45 };
const OBJECT_W = 0.27;     // room one object takes at the right end of its row

// ---------------------------------------------------------------- helpers (same rules as room/shelf.js)
function clean(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
  return g;
}
function tint(geo, rgb) {
  const n = geo.getAttribute('position').count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set(rgb, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
const E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
const matrix = (t = {}) => new THREE.Matrix4().compose(V.set(t.x || 0, t.y || 0, t.z || 0), Q.setFromEuler(E.set(t.rx || 0, t.ry || 0, t.rz || 0)), ONE);
const part = (geo, rgb, t) => tint(clean(geo).applyMatrix4(matrix(t)), rgb);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r1, r2, h, seg = 32) => new THREE.CylinderGeometry(r1, r2, h, seg);
const torus = (R, r, arc = Math.PI * 2, seg = 48) => new THREE.TorusGeometry(R, r, 10, seg, arc);
function rod(a, b, r, rgb, seg = 10) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const g = clean(cyl(r, r, d.length(), seg));
  g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), ONE));
  return tint(g, rgb);
}
// a small seeded random, so the case looks the same on every visit
function random(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// One book standing on the row floor, its spine towards the room. x is the middle of its thickness.
// Boards and spine in the cover colour, a paper block between them, so the top shows the pages.
function book(x, t, h, d, rgb, band, lean = 0) {
  const z = FRONT - d / 2, parts = [
    part(box(t - 0.004, h - 0.008, d - 0.006), PAPER, { y: h / 2 - 0.002, z: z - 0.002 }),
    part(box(0.0022, h, d), rgb, { x: -t / 2 + 0.0011, y: h / 2, z }),
    part(box(0.0022, h, d), rgb, { x: t / 2 - 0.0011, y: h / 2, z }),
    part(box(t, h, 0.0024), rgb, { y: h / 2, z: FRONT - 0.0012 }),
  ];
  if (band) for (const y of [h * 0.12, h * 0.80]) parts.push(part(box(t * 0.98, 0.007, 0.001), band, { y, z: FRONT + 0.0005 }));
  if (lean) {   // tipped over sideways against its neighbour, around its lower edge
    const m = new THREE.Matrix4().makeTranslation(x + Math.sign(lean) * t / 2, 0, 0)
      .multiply(new THREE.Matrix4().makeRotationZ(lean)).multiply(new THREE.Matrix4().makeTranslation(-Math.sign(lean) * t / 2, 0, 0));
    for (const g of parts) g.applyMatrix4(m);
  } else for (const g of parts) g.translate(x, 0, 0);
  return parts;
}
// a book lying flat, its spine towards the room; y is the height of its underside, w its length along the row
function flat(x, y, w, d, t, rgb, turn) {
  const z = FRONT - d / 2 - 0.01, m = matrix({ x, y: y + t / 2, z, ry: turn });
  return [part(box(w, t, d), rgb), part(box(w + 0.001, t - 0.004, d - 0.008), PAPER, { z: -0.004 })].map(g => g.applyMatrix4(m));
}

// ---------------------------------------------------------------- the kit of life objects
// Each returns its parts standing on y = 0, centred on x = 0, z = 0, within 0.26 wide (x), 0.24 deep (z)
// and 0.33 tall. c is the accent colour. To add a shape: add an entry and use its name as object.shape.
export const LIFE = {
  // a basketball on a low ring: the panel lines are a horizontal and a vertical great circle and two side curves
  basketball: () => {
    const r = 0.072, y = r + 0.012, out = [part(new THREE.SphereGeometry(r, 40, 28), [0.60, 0.21, 0.06], { y })];
    const line = (R, t) => part(torus(R, 0.0021, Math.PI * 2, 64), GRAPHITE, t);
    out.push(line(r + 0.0005, { y, rx: Math.PI / 2 }), line(r + 0.0005, { y }));
    for (const s of [-1, 1]) out.push(line(Math.sqrt(r * r - (0.66 * r) ** 2) + 0.0006, { y, z: s * 0.66 * r }));
    out.push(part(torus(0.036, 0.007, Math.PI * 2, 32), GRAPHITE, { y: 0.007, rx: Math.PI / 2 }));
    return out;
  },
  // a dumbbell lying on its plates
  dumbbell: c => {
    const R = 0.046, out = [rod([-0.12, R, 0], [0.12, R, 0], 0.0085, GRAPHITE, 16)];
    for (const s of [-1, 1]) {
      out.push(part(cyl(R, R, 0.022, 40), c, { x: s * 0.062, y: R, rz: Math.PI / 2 }));
      out.push(part(cyl(R * 0.82, R * 0.82, 0.018, 40), GRAPHITE, { x: s * 0.083, y: R, rz: Math.PI / 2 }));
      out.push(part(cyl(0.016, 0.016, 0.014, 24), GRAPHITE, { x: s * 0.102, y: R, rz: Math.PI / 2 }));
    }
    return out;
  },
  // headphones on a stand
  headphones: c => {
    const top = 0.245, R = 0.07, out = [part(cyl(0.05, 0.054, 0.012, 40), GRAPHITE, { y: 0.006 }), rod([0, 0.012, 0], [0, top - 0.006, 0], 0.006, GRAPHITE)];
    out.push(part(box(0.05, 0.008, 0.03), GRAPHITE, { y: top - 0.004 }));
    out.push(part(torus(R, 0.0075, Math.PI, 40), GRAPHITE, { y: top - R + 0.004 }));
    out.push(part(torus(R - 0.006, 0.006, Math.PI * 0.8, 32), [0.20, 0.19, 0.18], { y: top - R + 0.002, rz: Math.PI * 0.1 }));
    for (const s of [-1, 1]) {
      out.push(rod([s * R, top - R + 0.004, 0], [s * R, top - R - 0.03, 0], 0.005, GRAPHITE));
      out.push(part(cyl(0.040, 0.040, 0.030, 40), c, { x: s * (R + 0.004), y: top - R - 0.058, rz: Math.PI / 2 }));
      out.push(part(cyl(0.034, 0.036, 0.016, 40), GRAPHITE, { x: s * (R - 0.019), y: top - R - 0.058, rz: Math.PI / 2 }));
    }
    return out;
  },
  // a small car with a circuit board on top, and an electrode headband beside it
  car: c => {
    const out = [part(box(0.15, 0.032, 0.082), c, { x: 0.02, y: 0.042 })];
    out.push(part(box(0.085, 0.004, 0.056), GREEN, { x: 0.025, y: 0.064 }));
    for (const [x, z, w, d] of [[0.005, 0.01, 0.018, 0.016], [0.04, -0.012, 0.02, 0.014], [0.05, 0.016, 0.012, 0.012]])
      out.push(part(box(w, 0.008, d), GRAPHITE, { x, y: 0.070, z }));
    for (const x of [-0.03, 0.07]) for (const z of [-0.05, 0.05]) {
      out.push(part(cyl(0.022, 0.022, 0.016, 28), GRAPHITE, { x, y: 0.022, z, rx: Math.PI / 2 }));
      out.push(part(cyl(0.010, 0.010, 0.0175, 16), PAPER, { x, y: 0.022, z, rx: Math.PI / 2 }));
    }
    out.push(part(torus(0.05, 0.005, Math.PI * 2, 40), GRAPHITE, { x: -0.085, y: 0.005, z: 0.02, rx: Math.PI / 2 }));
    for (let k = 0; k < 4; k++) { const a = 0.4 + k * 0.75; out.push(part(cyl(0.007, 0.007, 0.006, 12), CREAM, { x: -0.085 + Math.cos(a) * 0.05, y: 0.012, z: 0.02 + Math.sin(a) * 0.05 })); }
    return out;
  },
  // a globe on a stand, its axis tilted
  globe: c => {
    const r = 0.068, y = 0.148, out = [part(cyl(0.045, 0.05, 0.012, 40), GRAPHITE, { y: 0.006 }), rod([0, 0.012, 0], [0, y - r - 0.012, 0], 0.006, GRAPHITE)];
    out.push(part(new THREE.SphereGeometry(r, 40, 28), c, { y }));
    for (const [lat, R] of [[0.30, 0.0], [0.62, 0.0]]) out.push(part(torus(Math.sqrt(r * r - (lat * r) ** 2) + 0.0006, 0.0014, Math.PI * 2, 48), CREAM, { y: y + lat * r, rx: Math.PI / 2 }));
    out.push(part(torus(r + 0.0006, 0.0014, Math.PI * 2, 48), CREAM, { y, rx: Math.PI / 2 }));
    out.push(part(torus(r + 0.010, 0.0035, Math.PI * 1.1, 48), GRAPHITE, { y, rz: Math.PI * 0.5 - 0.41 - Math.PI * 0.05, ry: 0.5 }));
    return out;
  },
};

// ---------------------------------------------------------------- the bookcase
export class Bookcase {
  // rows: { 'case-1': Object3D, ... } from the glTF.  probes: probes.json.  entries: content/projects.json (shown ones)
  constructor(scene, rows, probes, entries) {
    this.items = []; this.hits = [];
    const names = ORDER.filter(n => rows[n]);
    if (!names.length) return;
    const books = entries.filter(p => p.kind === 'library');
    const things = entries.filter(p => p.kind === 'life' && rows[p.object?.slot] && LIFE[p.object?.shape]);
    for (const p of entries) if (p.kind === 'life' && p.object && !things.includes(p)) console.warn('bookcase: no row or shape for', p.id);
    const topics = [...new Set(books.map(p => p.library?.topic || 'Other'))];
    // library books go to the eye-level rows first, at most 14 to a row
    const plan = Object.fromEntries(names.map(n => [n, { books: [], things: things.filter(p => p.object.slot === n) }]));
    let k = 0;
    for (const p of books) {
      while (k < names.length && plan[names[k]].books.length >= Math.max(0, 14 - plan[names[k]].things.length * 5)) k++;
      plan[names[Math.min(k, names.length - 1)]].books.push(p);
    }
    for (const name of names) this.row(scene, name, rows[name], probes[name], plan[name], topics);
  }

  row(scene, name, slot, probe, { books, things }, topics) {
    const W = slot.userData.width || 1.0, H = slot.userData.height || 0.37;
    const pos = slot.getWorldPosition(new THREE.Vector3()), quat = slot.getWorldQuaternion(new THREE.Quaternion());
    const rnd = random(name.split('-')[1] * 977 + 13);
    const plain = [];
    const size = () => ({ t: 0.017 + rnd() * 0.024, h: Math.min(H - 0.04, 0.19 + rnd() * 0.10), d: 0.13 + rnd() * 0.06 });
    const left = -W / 2 + 0.012, right = W / 2 - 0.012 - things.length * OBJECT_W;
    const stop = left + (right - left) * (books.length || things.length ? FILL[name] : FILL[name] * 0.8);
    let x = left;
    // a run of plain books, then the library's books, then plain books again up to the row's fill
    const plainRun = n => { for (let i = 0; i < n && x < stop; i++) { const s = size(); plain.push(...book(x + s.t / 2, s.t, s.h, s.d, PLAIN[Math.floor(rnd() * PLAIN.length)])); x += s.t + 0.0015; } };
    plainRun(2 + Math.floor(rnd() * 4));
    for (const p of books) {
      const t = 0.032 + rnd() * 0.012, h = Math.min(H - 0.05, 0.22 + rnd() * 0.06), d = 0.15 + rnd() * 0.04;
      const c = TOPIC[topics.indexOf(p.library?.topic || 'Other') % TOPIC.length];
      const geo = mergeGeometries(book(0, t, h, d, c, c === BLUE || c === ORANGE ? CREAM : GRAPHITE));
      this.add(scene, p, geo, new THREE.Vector3(x + t / 2, 0, 0), slot, pos, quat, probe, 'book');
      x += t + 0.0015;
    }
    plainRun(60);
    // the last book of the run leans over, or a short stack lies flat, so the row does not end like a wall
    if (rnd() < 0.5 && x + 0.1 < right) { const s = size(); plain.push(...book(x + s.t / 2 + s.h * Math.sin(0.2), s.t, s.h, s.d, PLAIN[Math.floor(rnd() * PLAIN.length)], null, 0.2)); }
    else if (x + 0.24 < right) { let y = 0; for (let i = 0; i < 3; i++) { const s = size(), th = 0.022 + rnd() * 0.012; plain.push(...flat(x + 0.13, y, s.h * 0.9, 0.15 + rnd() * 0.03, th, PLAIN[Math.floor(rnd() * PLAIN.length)], (rnd() - 0.5) * 0.25)); y += th; } }
    if (plain.length) {
      const mesh = new THREE.Mesh(mergeGeometries(plain), probeMaterial(0.12));
      mesh.position.copy(pos); mesh.quaternion.copy(quat); mesh.name = name + '-books';
      scene.add(mesh);
      this.items.push({ plain: true, mesh, probe, lift: 0, want: 0, base: pos.clone(), quat, out: new THREE.Vector3() });
    }
    things.forEach((p, i) => {
      const c = i % 2 ? BLUE : ORANGE;
      const geo = mergeGeometries(LIFE[p.object.shape](c).map(clean));
      this.add(scene, p, geo, new THREE.Vector3(W / 2 - 0.012 - OBJECT_W * (i + 0.5), 0, 0.01), slot, pos, quat, probe, 'object');
    });
  }

  add(scene, project, geo, at, slot, pos, quat, probe, form) {
    geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, probeMaterial(form === 'book' ? 0.12 : 0.7));
    const base = at.clone().applyQuaternion(quat).add(pos);
    mesh.position.copy(base); mesh.quaternion.copy(quat);
    mesh.name = (form === 'book' ? 'book-' : 'life-') + project.id;
    scene.add(mesh);
    const bb = geo.boundingBox, s = bb.getSize(new THREE.Vector3()), mid = bb.getCenter(new THREE.Vector3());
    s.set(Math.max(form === 'book' ? 0.05 : 0.2, s.x + 0.02), s.y + 0.04, s.z + 0.04);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(s.x, s.y, s.z));
    hit.position.copy(mid).applyQuaternion(quat).add(base); hit.quaternion.copy(quat); hit.visible = false;
    hit.updateMatrixWorld();
    scene.add(hit);
    // a book slides out of the row towards the visitor; an object rises a little, like on the shelf
    const out = form === 'book' ? new THREE.Vector3(0, 0, 0.05).applyQuaternion(quat) : new THREE.Vector3(0, 0.022, 0);
    // the card's close shot looks at the middle of the thing
    const focus = mid.clone().applyQuaternion(quat).add(base).setY(base.y);
    const item = { project, mesh, hit, quat, base, focus, probe, lift: 0, want: 0, out, form };
    hit.userData.item = item;
    this.items.push(item); this.hits.push(hit);
  }

  hover(item) { for (const i of this.items) if (!i.held) i.want = i === item ? 1 : 0; }
  hold(item) { for (const i of this.items) { i.held = i === item; i.want = i.held ? 1 : 0; } }
  update(dt) {
    const g = { sky: U.gSky.value, sun: U.gSun.value, lamp: U.gLamp.value, screen: U.gScreen.value };
    for (const it of this.items) {
      it.lift += (it.want - it.lift) * (1 - Math.exp(-dt * 9));
      it.mesh.position.copy(it.base).addScaledVector(it.out, it.lift);
      it.mesh.material.uniforms.uLift.value = it.form === 'object' ? it.lift : 0;
      const sh = it.mesh.material.uniforms.uSH.value;
      for (let k = 0; k < 9; k++) {
        sh[k].set(0, 0, 0);
        for (const layer in g) {
          const c = it.probe?.[layer]?.[k]; if (!c) continue;
          sh[k].x += c[0] * g[layer].x; sh[k].y += c[1] * g[layer].y; sh[k].z += c[2] * g[layer].z;
        }
      }
    }
  }
}
