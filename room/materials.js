// Materials for baked surfaces. Colour = albedo x baked light (four layers that add up:
// sky, sun, lamp, screen) + a little live specular so highlights move with the camera.
import * as THREE from 'three';
import { U, COMMON } from './glsl.js';

const KINDS = { plain: 0, floor: 1, wood: 2, wall: 3, metal: 4, leaf: 5 };

const vertex = /* glsl */`
uniform float uTime, uFly;
uniform vec2 uFlat;
varying vec2 vUv; varying vec3 vW, vN, vL;
void main(){
  vUv = vec2(uv.x, 1.0 - uv.y);
  vec3 p = position;
  #ifdef FLATTEN
    // the monitor loses its curve as the camera closes in, so the flat page fits it exactly on arrival
    p.z += (uFlat.y - (uFlat.x - sqrt(max(uFlat.x * uFlat.x - p.x * p.x, 0.)))) * uFly;
  #endif
  #if KIND == 5
    float w = smoothstep(0.55, 1.9, p.y);
    float ph = p.x * 3.1 + p.z * 2.7;
    p.x += (sin(uTime * 0.83 + ph) * 0.010 + sin(uTime * 0.31 + ph * 1.7) * 0.020) * w;
    p.z += (cos(uTime * 0.67 + ph * 1.3) * 0.010 + sin(uTime * 0.23 + ph) * 0.016) * w;
    p.y += sin(uTime * 0.9 + ph) * 0.005 * w;
  #endif
  vec4 wp = modelMatrix * vec4(p, 1.);
  vW = wp.xyz; vL = position;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const fragment = /* glsl */`
${COMMON}
uniform sampler2D tSky, tSun, tLamp, tScreen;
uniform vec3 gSky, gSun, gLamp, gScreen, uAlbedo, uLampPos, uLampColor;
uniform float uSpec, uRough, uGrain, uOccRef;
varying vec2 vUv; varying vec3 vW, vN, vL;

// What a glossy surface sees of the glass wall: the sky through it, cut by the mullions.
vec3 windowRefl(vec3 P, vec3 R, float rough){
  if (R.z > -1e-3) return vec3(0.);
  float t = (-3.5 - P.z) / R.z;
  vec3 h = P + R * t;
  float blur = 0.015 + rough * t * 0.16;
  float m = smoothstep(0., blur, h.y - 0.07) * smoothstep(0., blur, 3.11 - h.y) * smoothstep(0., blur, 4.48 - abs(h.x));
  float mx = abs(fract(h.x / 1.5 + .5) - .5) * 1.5;
  float bar = 1. - smoothstep(0.0225 - blur, 0.0225 + blur, mx);
  m *= 1. - bar * clamp(0.045 / (2. * blur), 0., 1.);
  float az = atan(R.x, -R.z);
  float sil = 0.012 + 0.05 * hash11(floor(az * 46.)) * hash11(floor(az * 11.) + 7.);
  vec3 sky = skyColor(R) * smoothstep(sil - 0.004 - rough * 0.05, sil + 0.008 + rough * 0.09, R.y);
  return (sky + uHaze * 0.25) * m;
}

void main(){
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vW);
  vec3 light = texture2D(tSky, vUv).rgb * gSky + texture2D(tSun, vUv).rgb * gSun
             + texture2D(tLamp, vUv).rgb * gLamp + texture2D(tScreen, vUv).rgb * gScreen;
  vec3 alb = uAlbedo;
  float gloss = 1.;
  #if KIND == 1
    float pw = 0.16, pl = 2.4;
    float row = floor(vW.x / pw);
    float off = hash11(row * 7.31) * pl;
    float seg = floor((vW.z + off) / pl);
    float id = hash21(vec2(row, seg));
    float grain = fbm(vec2(vW.x * 34. + id * 40., vW.z * 2.0 + id * 9.));
    float tone = mix(0.74, 1.2, id) * mix(0.84, 1.12, grain);
    float fx = fract(vW.x / pw), fz = fract((vW.z + off) / pl);
    float aa = fwidth(vW.x) / pw;
    float gap = smoothstep(0.004, 0.014 + aa, min(fx, 1. - fx)) * smoothstep(0.0004, 0.0012 + aa * .07, min(fz, 1. - fz));
    alb *= tone * mix(1., mix(0.5, 1., gap), clamp(1. - aa * 5., 0., 1.));
    gloss = mix(0.75, 1.15, grain) * mix(0.9, 1.1, id);
  #elif KIND == 2
    vec2 g = uGrain > 0.5 ? vec2(vL.z, vL.x) : vec2(vL.x, vL.z);
    float wav = fbm(vec2(g.x * 1.3, g.y * 7.));
    float grain = fbm(vec2(g.x * 4.0 + wav * 2.0, g.y * 70. + wav * 9.));
    float ring = sin(g.y * 55. + wav * 14.) * .5 + .5;
    alb *= mix(0.55, 1.25, grain) * mix(0.86, 1.08, ring);
    gloss = mix(0.8, 1.1, grain);
  #elif KIND == 3
    alb *= 0.96 + 0.08 * fbm(vec2(vW.x + vW.z, vW.y) * 1.7);
  #elif KIND == 5
    alb *= 0.8 + 0.5 * fbm(vL.xy * 9.);
  #endif
  vec3 col = alb * light;
  #ifdef SPEC
    float nv = max(dot(N, V), 0.);
    float F = 0.04 + 0.96 * pow(1. - nv, 5.);
    #if KIND == 2
      F = min(F, 0.30);            // oiled wood, not lacquer: no mirror at flat angles
    #endif
    #if KIND == 1
      // little sky light reaches here (under the desk, behind a chair): little reflection either
      gloss *= smoothstep(0.10, 0.85, dot(texture2D(tSky, vUv).rgb, vec3(0.333)) / mix(0.013, 0.0035, smoothstep(-3.0, 4.0, vW.z)));
    #endif
    col += windowRefl(vW, reflect(-V, N), uRough) * F * uSpec * gloss * gSky.b;
    vec3 Lv = uLampPos - vW; float d2 = dot(Lv, Lv); Lv *= inversesqrt(d2);
    float nh = max(dot(N, normalize(Lv + V)), 0.);
    float sh = mix(260., 30., uRough);
    col += uLampColor * gLamp * pow(nh, sh) * uSpec * gloss * (sh + 8.) / 420. * max(dot(N, Lv), 0.) / (0.15 + d2) * 0.6;
  #endif
  gl_FragColor = vec4(finish(col), 1.);
}`;

const cache = new Map();

// maps: { shell: {sky, sun, lamp, screen}, props: {...} } textures for the chosen light state
export function bakedMaterial(src, atlas, maps, grainAxis = 0, flatten = null) {
  const ud = src.userData || {};
  const key = `${src.name}|${atlas}|${grainAxis}|${flatten ? 1 : 0}`;
  if (cache.has(key)) return cache.get(key);
  const kind = KINDS[ud.kind] ?? 0;
  const t = maps[atlas];
  const m = new THREE.ShaderMaterial({
    name: src.name,
    defines: { KIND: kind, ...(ud.spec > 0 ? { SPEC: 1 } : {}), ...(flatten ? { FLATTEN: 1 } : {}) },
    uniforms: {
      ...U,
      tSky: t.sky, tSun: t.sun, tLamp: t.lamp, tScreen: t.screen,      // shared uniforms, see main.js
      uAlbedo: { value: new THREE.Color().fromArray(ud.albedo || [0.5, 0.5, 0.5]) },
      uSpec: { value: ud.spec || 0 }, uRough: { value: ud.rough ?? 0.5 }, uGrain: { value: grainAxis }, uOccRef: { value: 0.02 }, uFlat: { value: flatten || new THREE.Vector2(1, 0) },
    },
    vertexShader: vertex, fragmentShader: fragment,
    side: ud.double ? THREE.DoubleSide : THREE.FrontSide,
  });
  cache.set(key, m);
  return m;
}

// The glowing lamp globe: unlit, bright, a touch darker at the rim so it reads as a sphere.
export function glowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U },
    vertexShader: /* glsl */`varying vec3 vW, vN; void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz;
      vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */`${COMMON}
      uniform vec3 uLampColor, gLamp; varying vec3 vW, vN;
      void main(){ float nv = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.);
        vec3 c = uLampColor * (0.95 + 1.5 * pow(nv, 1.5)) + uLampColor.r * vec3(1.0, 0.85, 0.6) * 0.3 * pow(nv, 3.)
               + vec3(0.040, 0.036, 0.034);      // opal glass when the lamp is off
        gl_FragColor = vec4(finish(c), 1.); }`,
  });
}
