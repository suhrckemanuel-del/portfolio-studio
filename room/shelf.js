// The shelf: one object per project, placed at its slot, built from a fixed kit of shapes.
// Objects are lit by the baked light at their slot (probes.json), so they sit in the room's light.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, COMMON } from './glsl.js';

const ORANGE = [0.78, 0.25, 0.05], BLUE = [0.06, 0.19, 0.70], GRAPHITE = [0.045, 0.047, 0.055];
const P = 0.014;   // plinth height

function paint(geo, rgb, y = 0, ry = 0) {
  if (ry) geo.rotateY(ry);
  geo.translate(0, y, 0);
  const n = geo.getAttribute('position').count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set(rgb, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r1, r2, h, seg = 48) => new THREE.CylinderGeometry(r1, r2, h, seg);

// The kit. Each entry returns the parts of the body, standing on y = P. c is the body colour.
// To add a shape: add one entry here and use its name as object.shape in content/projects.json.
export const KIT = {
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

function material() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uSH: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) }, uLift: { value: 0 } },
    vertexShader: /* glsl */`attribute vec3 color; varying vec3 vW, vN, vC, vL;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vL = position; vC = color;
        vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */`${COMMON}
      uniform vec3 uSH[9]; uniform float uLift; uniform vec3 gSky;
      varying vec3 vW, vN, vC, vL;
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        vec3 irr = uSH[0] + uSH[1] * N.x + uSH[2] * N.y + uSH[3] * N.z + uSH[4] * N.x * N.y + uSH[5] * N.y * N.z
                 + uSH[6] * (3. * N.z * N.z - 1.) + uSH[7] * N.x * N.z + uSH[8] * (N.x * N.x - N.y * N.y);
        irr = max(irr, vec3(0.));
        float ao = mix(0.55, 1., smoothstep(0.0, 0.06, vL.y - ${P.toFixed(3)})) * mix(0.8, 1., smoothstep(-1., 0.3, N.y));
        vec3 col = vC * irr * ao * (1. + 0.25 * uLift);
        vec3 R = reflect(-V, N);
        float F = 0.04 + 0.96 * pow(1. - max(dot(N, V), 0.), 5.);
        // the board above hides the sky from upward faces, so only the sides pick up the window
        float m = smoothstep(0.1, -0.5, R.z) * smoothstep(-0.02, 0.12, R.y) * (1. - smoothstep(0.35, 0.8, N.y));
        col += skyColor(R) * m * F * 0.45 * gSky.b;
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
      const body = make(index % 2 ? ORANGE : BLUE);
      const geo = mergeGeometries([paint(box(0.17, P, 0.17), GRAPHITE, P / 2), ...body]);
      const mesh = new THREE.Mesh(geo, material());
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
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.30));
      hit.position.copy(pos); hit.position.y += 0.22; hit.quaternion.copy(quat); hit.visible = false;
      hit.updateMatrixWorld();
      scene.add(hit);
      const item = { project, mesh, hit, base: pos.clone(), probe: probes[slotName], lift: 0, want: 0 };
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
