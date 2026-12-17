// The shelf: one object per project, placed at its slot, built from a fixed kit of shapes.
// Objects are lit by the baked light at their slot (probes.json), so they sit in the room's light.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, COMMON } from './glsl.js';

const ORANGE = [0.78, 0.25, 0.05], BLUE = [0.06, 0.19, 0.70], GRAPHITE = [0.045, 0.047, 0.055];
const PAPER = [0.60, 0.565, 0.50], PAPER_DARK = [0.40, 0.375, 0.33];
const P = 0.014;   // plinth height

// --------------------------------------------------------------- helpers
// Every part ends as a non-indexed geometry with position, normal and color only, so parts of any
// kind (boxes, lathes, plates) merge into one geometry per object.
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
function paint(geo, rgb, y = 0, ry = 0) {
  if (ry) geo.rotateY(ry);
  geo.translate(0, y, 0);
  return tint(geo, rgb);
}
const E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
const matrix = (t = {}) => new THREE.Matrix4().compose(V.set(t.x || 0, t.y || 0, t.z || 0), Q.setFromEuler(E.set(t.rx || 0, t.ry || 0, t.rz || 0)), ONE);
// one part: rotated (x, then y, then z), moved to (x, y, z), painted
const part = (geo, rgb, t) => tint(clean(geo).applyMatrix4(matrix(t)), rgb);
// move a list of finished parts together (a panel with its cells, a folder with its sheets)
const group = (parts, t) => { const m = t.isMatrix4 ? t : matrix(t); for (const g of parts) g.applyMatrix4(m); return parts; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r1, r2, h, seg = 48) => new THREE.CylinderGeometry(r1, r2, h, seg);
// a round bar from point a to point b
function rod(a, b, r, rgb, seg = 10) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const g = clean(cyl(r, r, d.length(), seg));
  g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), ONE));
  return tint(g, rgb);
}
// a surface of revolution around +y from a list of [r, y]; drawn from both sides
const lathe = (pts, rgb, seg = 48) => tint(clean(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg)), rgb);
// a flat polygon (a fan from the first point), drawn from both sides
function plate(pts, rgb) {
  const p = [];
  for (let i = 1; i < pts.length - 1; i++) p.push(...pts[0], ...pts[i], ...pts[i + 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return tint(g, rgb);
}
const ring = (R, r, rgb, t, seg = 48) => part(new THREE.TorusGeometry(R, r, 10, seg), rgb, t);

// --------------------------------------------------------------- the kit
// Each entry returns the parts of the body, standing on y = P, in the slot's frame:
// x along the shelf, y up, z out of the compartment towards the room (the window is at -x).
// c is the body colour. To add a shape: add one entry here and use its name as object.shape
// in content/projects.json. Keep it within 0.30 wide (x), 0.22 deep (z) and 0.38 tall.
export const KIT = {
  // A solar panel tilted towards the room on a rack, a stack of tokens beside it.
  solar: c => {
    const panel = [part(box(0.21, 0.010, 0.14), c)];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++)
      panel.push(part(box(0.046, 0.004, 0.040), GRAPHITE, { x: -0.0765 + i * 0.051, y: 0.0065, z: -0.044 + j * 0.044 }));
    const px = -0.035, out = [...group(panel, { x: px, y: 0.175, z: -0.01, rx: 0.95 })];
    for (const s of [-1, 1]) {
      const x = px + s * 0.08;
      out.push(rod([x, P, 0.03], [x, 0.118, 0.03], 0.0045, GRAPHITE));
      out.push(rod([x, P, -0.062], [x, 0.226, -0.052], 0.0045, GRAPHITE));
      out.push(part(box(0.012, 0.007, 0.115), GRAPHITE, { x, y: P + 0.0035, z: -0.016 }));
    }
    // tokens: a tall stack in front, a short one behind; graphite edges make each token readable
    const T = 0.034, th = 0.012;
    const stack = (x, z, n, seed) => { for (let k = 0; k < n; k++) {
      const j = ((k * 7 + seed) % 5 - 2) * 0.0012, y = P + th / 2 + k * (th + 0.0012);
      out.push(part(cyl(T, T, th, 36), c, { x: x + j, y, z: z - j }));
      if (k < n - 1) out.push(part(cyl(T - 0.002, T - 0.002, 0.0012, 36), GRAPHITE, { x: x + j, y: y + th / 2 + 0.0006, z: z - j }));
    } };
    stack(0.105, 0.048, 6, 1);
    stack(0.112, -0.03, 3, 3);
    return out;
  },

  // A letter tray with envelopes lying in it, one standing up with its flap and a stamp.
  letters: c => {
    const out = [
      part(box(0.25, 0.010, 0.18), c, { y: P + 0.005 }),
      part(box(0.25, 0.062, 0.008), c, { y: P + 0.031, z: -0.086 }),
      part(box(0.25, 0.022, 0.008), c, { y: P + 0.011, z: 0.086 }),
    ];
    // side walls fall from the back to the front
    for (const s of [-1, 1]) {
      const x = s * 0.121, y0 = P + 0.010, f = 0.008 / 2 * s;
      const pts = [[x, y0, 0.09], [x, y0, -0.09], [x, P + 0.062, -0.09], [x, P + 0.022, 0.09]];
      out.push(plate(pts.map(p => [p[0] + f, p[1], p[2]]), c), plate(pts.map(p => [p[0] - f, p[1], p[2]]), c));
      out.push(plate([[x - 0.004, P + 0.062, -0.09], [x + 0.004, P + 0.062, -0.09], [x + 0.004, P + 0.022, 0.09], [x - 0.004, P + 0.022, 0.09]], c));
    }
    [0.03, -0.05, 0.075].forEach((r, k) => out.push(part(box(0.205, 0.005, 0.125), k === 1 ? PAPER_DARK : PAPER, { y: P + 0.0125 + k * 0.0058, z: 0.012, ry: r })));
    // two envelopes standing at the back: the front one with its flap and a stamp
    const ew = 0.2, h = 0.15;
    out.push(...group([part(box(ew - 0.012, h - 0.016, 0.005), PAPER_DARK)], { x: 0.022, y: P + 0.012 + (h - 0.016) / 2, z: -0.074, rx: -0.2 }));
    const env = [
      part(box(ew, h, 0.005), PAPER),
      plate([[-ew / 2, h / 2, 0.0028], [0, h / 2 - 0.07, 0.0028], [ew / 2, h / 2, 0.0028]], PAPER_DARK),
      part(box(0.026, 0.03, 0.002), c, { x: ew / 2 - 0.027, y: h / 2 - 0.026, z: 0.0035 }),
    ];
    out.push(...group(env, { x: -0.012, y: P + 0.012 + h / 2, z: -0.052, rx: -0.15 }));
    return out;
  },

  // A small house (an architect's model: pale walls, coloured roof) with a toolbox in front of it.
  house: c => {
    const hx = -0.045, hz = -0.035, w = 0.15, d = 0.12, wall = 0.10, top = P + wall, rise = 0.072, over = 0.012;
    const out = [part(box(w, wall, d), PAPER, { x: hx, y: P + wall / 2, z: hz })];
    for (const z of [hz + d / 2, hz - d / 2])
      out.push(plate([[hx - w / 2, top, z], [hx + w / 2, top, z], [hx, top + rise, z]], PAPER));
    // two roof slabs from the eaves (with an overhang) to the ridge, resting on the gables
    const ang = Math.atan2(rise, w / 2), th = 0.011;
    for (const s of [-1, 1]) {
      const ex = hx + s * (w / 2 + over), ey = top - over * Math.tan(ang), len = Math.hypot(hx - ex, top + rise - ey);
      out.push(part(box(len, th, d + 0.026), c, { x: (ex + hx) / 2 + s * Math.sin(ang) * th / 2, y: (ey + top + rise) / 2 + Math.cos(ang) * th / 2, z: hz, rz: -s * ang }));
    }
    out.push(part(box(0.018, 0.05, 0.018), c, { x: hx + 0.04, y: top + 0.045, z: hz - 0.02 }));
    out.push(part(box(0.030, 0.056, 0.004), GRAPHITE, { x: hx - 0.035, y: P + 0.028, z: hz + d / 2 + 0.002 }));
    out.push(part(box(0.034, 0.030, 0.004), GRAPHITE, { x: hx + 0.028, y: P + 0.062, z: hz + d / 2 + 0.002 }));
    // the toolbox
    const tx = 0.088, tz = 0.068;
    out.push(part(box(0.105, 0.042, 0.052), c, { x: tx, y: P + 0.021, z: tz }));
    out.push(part(box(0.111, 0.009, 0.058), c, { x: tx, y: P + 0.0465, z: tz }));
    out.push(part(box(0.105, 0.003, 0.0535), GRAPHITE, { x: tx, y: P + 0.0405, z: tz }));
    for (const s of [-1, 1]) out.push(part(box(0.006, 0.022, 0.008), GRAPHITE, { x: tx + s * 0.032, y: P + 0.062, z: tz }));
    out.push(part(box(0.070, 0.007, 0.010), GRAPHITE, { x: tx, y: P + 0.0745, z: tz }));
    out.push(part(box(0.014, 0.012, 0.004), GRAPHITE, { x: tx, y: P + 0.036, z: tz + 0.028 }));
    return out;
  },

  // A file folder standing on its spine, sheets showing at the top, a magnifying glass leaning on it.
  folder: c => {
    const fw = 0.21, fh = 0.15, f = [
      part(box(fw, fh, 0.004), c, { z: -0.009 }),
      part(box(fw, fh - 0.034, 0.004), c, { y: -0.017, z: 0.009 }),
      part(box(fw, 0.006, 0.022), c, { y: -fh / 2 + 0.003 }),
      part(box(0.062, 0.02, 0.004), c, { x: -0.062, y: fh / 2 + 0.01, z: -0.009 }),
      part(box(0.038, 0.009, 0.002), PAPER, { x: -0.062, y: fh / 2 + 0.011, z: -0.0065 }),
      part(box(fw - 0.016, fh - 0.004, 0.010), PAPER, { x: 0.004, y: 0.002 }),
      part(box(fw - 0.03, fh - 0.002, 0.003), PAPER_DARK, { x: 0.012, y: 0.004, z: 0.0045 }),
    ];
    const lean = -0.13, fy = P + fh / 2 + 0.003, fz = -0.045, out = group(f, { x: -0.03, y: fy, z: fz, rx: lean });
    // the magnifier: lens in the xy plane, handle down to the right
    const R = 0.047, a = -Math.PI / 4, u = [Math.cos(a), Math.sin(a)];
    const h0 = R + 0.007, h1 = h0 + 0.074;
    const mag = [
      // no lens disc: an opaque disc reads as a mirror; through the empty ring the folder shows, as through glass
      ring(R, 0.0075, GRAPHITE, {}),
      rod([u[0] * (R + 0.004), u[1] * (R + 0.004), 0], [u[0] * h0, u[1] * h0, 0], 0.0062, c),
      rod([u[0] * h0, u[1] * h0, 0], [u[0] * h1, u[1] * h1, 0], 0.0095, GRAPHITE, 14),
    ];
    // lens centre high enough that the handle end touches the plinth; the glass lies against the front leaf
    const cy = P + h1 * 0.7071 + 0.008, yl = cy - fy;
    const front = fz + yl * Math.sin(lean) + 0.011 * Math.cos(lean);
    out.push(...group(mag, { x: 0.01, y: cy, z: front + 0.0085, rx: lean, rz: 0.08 }));
    return out;
  },

  // A funnel in a ring stand on three legs, one finished piece under the spout.
  funnel: c => {
    const top = 0.285, R = 0.112, neck = 0.13, rn = 0.02;
    const out = [
      lathe([[rn, neck], [R, top]], c),
      lathe([[0.011, 0.062], [0.011, neck - 0.006], [rn, neck]], c, 32),
      ring(R, 0.0045, c, { y: top, rx: Math.PI / 2 }),
      ring(0.0125, 0.003, c, { y: 0.062, rx: Math.PI / 2 }, 24),
    ];
    const ry = 0.178, rr = rn + (ry - neck) / (top - neck) * (R - rn) + 0.004;
    out.push(ring(rr, 0.0045, GRAPHITE, { y: ry, rx: Math.PI / 2 }));
    for (let k = 0; k < 3; k++) {
      const t = Math.PI / 2 + 0.5 + k * 2 * Math.PI / 3, cs = Math.cos(t), sn = Math.sin(t);
      out.push(rod([rr * cs, ry, rr * sn], [0.095 * cs, P, 0.095 * sn], 0.004, GRAPHITE));
    }
    out.push(part(box(0.032, 0.026, 0.032), PAPER, { y: P + 0.013, ry: 0.3 }));
    return out;
  },

  // A radar dish on a turntable and mast, its bowl turned towards the window.
  radar: c => {
    const R = 0.115, depth = 0.046, prof = [];
    for (let i = 0; i <= 10; i++) { const r = R * i / 10; prof.push([Math.max(r, 0.0001), depth * (r / R) ** 2]); }
    const dish = [
      lathe(prof, c, 48),
      ring(R, 0.0045, c, { y: depth, rx: Math.PI / 2 }),
      part(cyl(0.028, 0.022, 0.022, 32), GRAPHITE, { y: -0.009 }),
      rod([0, 0, 0], [0, 0.088, 0], 0.0038, GRAPHITE),
      part(cyl(0.011, 0.008, 0.02, 20), GRAPHITE, { y: 0.094 }),
    ];
    for (let k = 0; k < 3; k++) {
      const t = k * 2 * Math.PI / 3 + 0.3;
      dish.push(rod([R * Math.cos(t), depth, R * Math.sin(t)], [0, 0.09, 0], 0.0022, GRAPHITE, 6));
    }
    const n = new THREE.Vector3(-0.5, 0.62, 0.6).normalize(), y0 = 0.185;
    group(dish, new THREE.Matrix4().compose(new THREE.Vector3(0.02, y0, -0.01), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n), ONE));
    // the hub sits on the mast: mast top under the back of the dish
    return [
      part(cyl(0.062, 0.072, 0.026), c, { y: P + 0.013 }),
      part(cyl(0.036, 0.040, 0.018, 32), GRAPHITE, { y: P + 0.035 }),
      rod([0.02, P + 0.04, -0.01], [0.02 - n.x * 0.02, y0 - n.y * 0.02, -0.01 - n.z * 0.02], 0.011, GRAPHITE, 16),
      ...dish,
    ];
  },

  // Abstract shapes from the first build. Kept for projects that do not want an object.
  tower: c => [paint(box(0.086, 0.19, 0.086), c, P + 0.095), paint(box(0.060, 0.10, 0.060), c, P + 0.24, 0.0),
               paint(box(0.034, 0.055, 0.034), c, P + 0.3175)],
  sphere: c => [paint(new THREE.SphereGeometry(0.088, 48, 32), c, P + 0.088)],
  // a triangular prism lying down, its triangle towards the room
  prism: c => [paint(cyl(0.125, 0.125, 0.15, 3).rotateX(-Math.PI / 2), c, P + 0.0625, 0.5)],
  cube: c => [paint(box(0.138, 0.138, 0.138), c, P + 0.069, 0.55)],
  ring: c => [paint(new THREE.TorusGeometry(0.086, 0.025, 24, 72), c, P + 0.111, 0.45)],
  stack: c => [paint(cyl(0.092, 0.092, 0.052), c, P + 0.026), paint(cyl(0.068, 0.068, 0.052), c, P + 0.078),
               paint(cyl(0.044, 0.044, 0.052), c, P + 0.130), paint(cyl(0.020, 0.020, 0.052), c, P + 0.182)],
};

// gloss: how much of the window the surfaces reflect (1 for the shelf's painted objects, low for paper)
export function probeMaterial(gloss = 1) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,     // lathes and plates are single surfaces
    uniforms: { ...U, uSH: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) }, uLift: { value: 0 }, uGloss: { value: gloss } },
    vertexShader: /* glsl */`attribute vec3 color; varying vec3 vW, vN, vC, vL;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vL = position; vC = color;
        vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */`${COMMON}
      uniform vec3 uSH[9]; uniform float uLift, uGloss; uniform vec3 gSky;
      varying vec3 vW, vN, vC, vL;
      void main(){
        vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vW);
        vec3 irr = uSH[0] + uSH[1] * N.x + uSH[2] * N.y + uSH[3] * N.z + uSH[4] * N.x * N.y + uSH[5] * N.y * N.z
                 + uSH[6] * (3. * N.z * N.z - 1.) + uSH[7] * N.x * N.z + uSH[8] * (N.x * N.x - N.y * N.y);
        irr = max(irr, vec3(0.));
        float ao = mix(0.55, 1., smoothstep(0.0, 0.06, vL.y - ${P.toFixed(3)})) * mix(0.8, 1., smoothstep(-1., 0.3, N.y));
        vec3 col = vC * irr * ao * (1. + 0.25 * uLift);
        vec3 R = reflect(-V, N);
        float F = 0.04 + 0.96 * pow(1. - max(dot(N, V), 0.), 5.);
        // the board above hides the sky from upward faces, so only the sides pick up the window
        float m = smoothstep(0.1, -0.5, R.z) * smoothstep(-0.02, 0.12, R.y) * (1. - smoothstep(0.35, 0.8, N.y));
        col += skyColor(R) * m * F * 0.45 * gSky.b * uGloss;
        gl_FragColor = vec4(finish(col), 1.);
      }`,
  });
}

export class Shelf {
  // slots: { 'shelf-1': Object3D, ... } from the glTF.  probes: probes.json.  projects: content/projects.json
  constructor(scene, slots, probes, projects) {
    this.items = [];
    this.hits = [];
    for (const project of projects) {
      const slotName = project.object?.slot, slot = slots[slotName], make = KIT[project.object?.shape];
      if (!slot || !make) { console.warn('shelf: no slot or shape for', project.id); continue; }
      const index = Number(slotName.split('-')[1]) || 1;
      const body = make(index % 2 ? ORANGE : BLUE).map(clean);
      // the plinth follows the body's footprint
      const foot = mergeGeometries(body); foot.computeBoundingBox();
      const fb = foot.boundingBox; foot.dispose();
      const pw = Math.max(0.17, fb.max.x - fb.min.x + 0.03), pd = Math.max(0.17, fb.max.z - fb.min.z + 0.03);
      const plinth = clean(box(pw, P, pd)).translate((fb.min.x + fb.max.x) / 2, P / 2, (fb.min.z + fb.max.z) / 2);
      const geo = mergeGeometries([tint(plinth, GRAPHITE), ...body]);
      geo.computeBoundingBox();
      const mesh = new THREE.Mesh(geo, probeMaterial());
      const pos = slot.getWorldPosition(new THREE.Vector3()), quat = slot.getWorldQuaternion(new THREE.Quaternion());
      mesh.position.copy(pos); mesh.quaternion.copy(quat);
      mesh.name = 'object-' + project.id;
      scene.add(mesh);
      // soft contact shadow on the board
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uLift: mesh.material.uniforms.uLift },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `uniform float uLift; varying vec2 vUv; void main(){ float r = length(vUv) * 2.;
          gl_FragColor = vec4(0., 0., 0., (exp(-r * r * (5. + 4. * (1. - uLift))) * 0.62) * (1. - 0.35 * uLift)); }`,
      }));
      shadow.rotation.x = -Math.PI / 2; shadow.position.copy(pos); shadow.position.y += 0.0015; shadow.renderOrder = 1;
      scene.add(shadow);
      // hit box: the object's bounds with a margin (and the lift), never smaller than the old fixed box
      const bb = geo.boundingBox, size = bb.getSize(new THREE.Vector3()), mid = bb.getCenter(new THREE.Vector3());
      size.set(Math.max(0.34, size.x + 0.06), Math.max(0.44, size.y + 0.09), Math.max(0.30, size.z + 0.06));
      const hit = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z));
      hit.position.set(mid.x, size.y / 2, mid.z).applyQuaternion(quat).add(pos);
      hit.quaternion.copy(quat); hit.visible = false;
      hit.updateMatrixWorld();
      scene.add(hit);
      const item = { project, mesh, hit, index, quat, base: pos.clone(), probe: probes[slotName], lift: 0, want: 0 };
      hit.userData.item = item;
      this.items.push(item); this.hits.push(hit);
    }
  }
  hover(item) { for (const i of this.items) if (!i.held) i.want = i === item ? 1 : 0; }
  hold(item) { for (const i of this.items) { i.held = i === item; i.want = i.held ? 1 : 0; } }
  update(dt) {
    const g = { sky: U.gSky.value, sun: U.gSun.value, lamp: U.gLamp.value, screen: U.gScreen.value };
    for (const it of this.items) {
      it.lift += (it.want - it.lift) * (1 - Math.exp(-dt * 9));
      it.mesh.position.y = it.base.y + it.lift * 0.028;
      it.mesh.material.uniforms.uLift.value = it.lift;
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
