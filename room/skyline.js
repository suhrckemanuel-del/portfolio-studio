// The live view outside: sky dome, an invented city in layers, and the ground far below.
// Nothing here is baked. Windows are drawn in the shader and a few switch on over time.
import * as THREE from 'three';
import { U, COMMON } from './glsl.js';

const EYE = 151.5;      // metres above the street: forty floors up
const FOG = /* glsl */`
vec3 hazed(vec3 c, vec3 world, float lights){
  vec3 dir = world - cameraPosition; float dist = length(dir); dir /= dist;
  // haze thickens towards the streets, so towers rise out of it in layers
  float f = 1. - exp(-dist / 3000. * (1. + 1.5 * smoothstep(20., -150., world.y)));
  vec3 glow = skyColor(normalize(vec3(dir.x, 0.012, dir.z)));
  vec3 fogc = mix(uHaze, glow, 0.10 + 0.34 * f * f);
  return mix(c, fogc, f) ;
}`;

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function buildSkyline(scene) {
  const group = new THREE.Group();
  group.name = 'skyline';

  // ---- sky dome
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(9000, 48, 24),
    new THREE.ShaderMaterial({
      uniforms: { ...U }, side: THREE.BackSide, depthWrite: false,
      vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = p.xyww; }`,
      fragmentShader: /* glsl */`${COMMON}
        varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          vec3 c = skyColor(d);
          // thin cloud bands low in the sky, dark on top and lit from below by the last light
          float az = atan(d.x, -d.z);
          float e = d.y;
          float band = fbm(vec2(az * 2.2 + 3., e * 30.)) * fbm(vec2(az * 0.7 - 1., e * 9. + 4.));
          float cl = smoothstep(0.20, 0.42, band) * smoothstep(0.015, 0.06, e) * (1. - smoothstep(0.16, 0.36, e));
          vec3 cloud = mix(uMid * 0.45, uLow * 1.15, smoothstep(0.16, 0.03, e));
          c = mix(c, cloud, cl * 0.55);
          c = mix(c, uHaze, smoothstep(0.0, -0.05, d.y));
          gl_FragColor = vec4(finish(c), 1.);
        }`,
    }));
  sky.frustumCulled = false; sky.renderOrder = -10;
  group.add(sky);

  // ---- buildings: one box, many instances. Tops are placed by the angle they reach
  // above or below the horizon as seen from the room, which is what composes the skyline.
  const rnd = mulberry(4021);
  const pos = [], size = [], misc = [];
  const add = (x, z, w, d, topAngle, tall) => {
    const dist = Math.hypot(x, z);
    const h = Math.max(24, EYE + Math.tan(topAngle) * dist);
    const seed = rnd() * 100, yaw = (rnd() - 0.5) * 0.5, k = rnd();
    pos.push(x, -EYE + h / 2 - 1.5, z); size.push(w, h, d); misc.push(seed, yaw, tall ? 1 : 0, k);
    if (tall || k > 0.55) {                     // a narrower crown, and on some towers a mast
      const ch = h * (0.06 + 0.12 * rnd()), cw = 0.45 + 0.3 * rnd();
      pos.push(x, -EYE + h - 1.5 + ch / 2, z); size.push(w * cw, ch, d * cw); misc.push(seed, yaw, 1, k);
      if (tall && rnd() > 0.45) { const mh = h * (0.08 + 0.10 * rnd()); pos.push(x, -EYE + h - 1.5 + ch + mh / 2, z); size.push(2.2, mh, 2.2); misc.push(seed + 50, yaw, 2, k); }
    }
  };
  for (let i = 0; i < 1100; i++) {
    const z = -(460 + 5200 * Math.pow(rnd(), 1.6));
    const x = (rnd() - 0.5) * (1500 + Math.abs(z) * 1.7);
    const far = Math.min(1, Math.abs(z) / 3000);
    let a = -0.16 + 0.17 * Math.pow(rnd(), 0.75) * (0.55 + 0.45 * far);
    if (Math.abs(z) < 700) a = Math.min(a, -0.07 - rnd() * 0.12);
    const s = 24 + rnd() * 34 + far * 22;
    add(x, z, s, s * (0.7 + rnd() * 0.6), a, false);
  }
  for (let i = 0; i < 34; i++) {              // towers that break the horizon
    const z = -(520 + 2600 * Math.pow(rnd(), 1.3));
    const x = (rnd() - 0.5) * (1100 + Math.abs(z) * 1.25);
    const s = 26 + rnd() * 20;
    add(x, z, s, s * (0.8 + rnd() * 0.4), 0.010 + 0.060 * Math.pow(rnd(), 2.4), true);
  }
  [[-700, -1150, 40, 36, 0.098], [-520, -1500, 32, 32, 0.066], [300, -1250, 36, 40, 0.086],
   [900, -1700, 42, 38, 0.070], [1500, -1500, 40, 40, 0.052], [-1500, -1900, 46, 42, 0.060],
   [60, -2400, 40, 40, 0.056]].forEach(t => add(t[0], t[1], t[2], t[3], t[4], true));

  const box = new THREE.BoxGeometry(1, 1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = box.index; geo.setAttribute('position', box.getAttribute('position')); geo.setAttribute('normal', box.getAttribute('normal'));
  geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(size), 3));
  geo.setAttribute('aMisc', new THREE.InstancedBufferAttribute(new Float32Array(misc), 4));
  geo.instanceCount = pos.length / 3;
  const city = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { ...U },
    vertexShader: /* glsl */`
      attribute vec3 aPos, aSize; attribute vec4 aMisc;
      varying vec3 vW, vL, vN, vSize; varying vec4 vMisc;
      void main(){
        float c = cos(aMisc.y), s = sin(aMisc.y);
        vec3 l = position * aSize;
        // taller towers step in near the top
        float topT = smoothstep(0.30, 0.5, position.y) * aMisc.z;
        l.xz *= 1. - 0.0 * topT;
        vL = l; vSize = aSize; vMisc = aMisc;
        vN = vec3(c * normal.x + s * normal.z, normal.y, -s * normal.x + c * normal.z);
        vW = aPos + vec3(c * l.x + s * l.z, l.y, -s * l.x + c * l.z);
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: /* glsl */`${COMMON}${FOG}
      varying vec3 vW, vL, vN, vSize; varying vec4 vMisc;
      void main(){
        vec3 N = normalize(vN);
        vec3 V = normalize(vW - cameraPosition);
        float seed = vMisc.x;
        bool roof = abs(N.y) > 0.5 || vMisc.z > 1.5;
        vec3 sunSide = normalize(vec3(-uSunDir.x, 0., -uSunDir.z));
        float warm = max(dot(N, sunSide), 0.);
        vec3 base = mix(vec3(0.010, 0.012, 0.024), vec3(0.030, 0.028, 0.040), hash11(seed));
        vec3 c = base * (0.45 + uHigh * 2.0) + base * uLow * warm * 1.6;
        vec3 lights = vec3(0.);
        if (!roof) {
          // glassy fronts pick up the sky
          vec3 R = reflect(V, N); R.y = abs(R.y);
          c += skyColor(R) * (0.025 + 0.10 * hash11(seed + 3.)) * (0.45 + 0.55 * warm);
          float u = (abs(N.x) > abs(N.z) ? vL.z : vL.x) + 400.;
          float v = vL.y + vSize.y * .5;
          vec2 cs = vec2(2.7 + 1.4 * hash11(seed + 9.), 3.6);
          vec2 g = vec2(u, v) / cs;
          vec2 cell = floor(g), f = fract(g);
          float face = floor(abs(N.x) * 2. + N.z + 2.5);
          float office = step(0.55, hash11(seed + 5.));
          float h = mix(hash21(cell + seed + face * 13.), hash21(vec2(cell.y, seed + face)), office * 0.55);
          float h2 = hash21(cell * 1.7 + seed + 40.);
          float p0 = 0.06 + 0.22 * hash11(seed + 1.);
          // a few more windows switch on as the evening goes on
          float late = smoothstep(0., 3., uTime - h2 * 150.) * step(h, p0 + 0.14);
          float on = max(step(h, p0), late);
          float win = step(0.24, f.x) * step(f.x, 0.76) * step(0.30, f.y) * step(f.y, 0.70);
          float fw = max(fwidth(g.x), fwidth(g.y));
          float detail = 1. - smoothstep(0.30, 0.85, fw);
          vec3 tint = mix(vec3(1.0, 0.56, 0.22), vec3(0.50, 0.72, 1.0), step(0.86, hash21(cell + seed * 3.)));
          float amount = mix((p0 + 0.05) * 0.21, on * win, detail);
          vec3 avgTint = mix(vec3(1.0, 0.60, 0.26), vec3(0.5, 0.72, 1.0), 0.2);
          lights = mix(avgTint, tint, detail) * amount * (0.3 + 1.2 * h2) * 1.25;
          // floor lines between the storeys, only when close enough to resolve
          c *= mix(1., 0.72 + 0.28 * step(0.10, f.y), detail);
        }
        vec3 dir = vW - cameraPosition; float dist = length(dir);
        float f = 1. - exp(-dist / 2300. * (1. + 1.0 * smoothstep(20., -150., vW.y)));
        c = hazed(c, vW, 0.) + lights * (1. - f * 0.82);
        gl_FragColor = vec4(finish(c), 1.);
      }`,
  }));
  city.frustumCulled = false;
  group.add(city);

  // ---- the streets below
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(26000, 16000), new THREE.ShaderMaterial({
    uniforms: { ...U },
    vertexShader: /* glsl */`varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */`${COMMON}${FOG}
      varying vec3 vW;
      void main(){
        vec2 p = vW.xz;
        vec2 g = abs(fract(p / vec2(118., 96.)) - .5) * vec2(118., 96.);
        vec2 aa = fwidth(p);
        float street = max(1. - smoothstep(4., 6. + aa.x, g.x), 1. - smoothstep(4., 6. + aa.y, g.y));
        float fade = clamp(1. - max(aa.x, aa.y) / 60., 0., 1.);
        vec3 c = vec3(0.012, 0.013, 0.02) + vec3(1.0, 0.50, 0.17) * street * 0.09 * (0.35 + 0.65 * fade);
        float f = 1. - exp(-length(vW - cameraPosition) / 2300.);
        c = hazed(c, vW, 0.);
        gl_FragColor = vec4(finish(c), 1.);
      }`,
  }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -EYE, -7000);
  ground.frustumCulled = false;
  group.add(ground);

  scene.add(group);
  return group;
}
