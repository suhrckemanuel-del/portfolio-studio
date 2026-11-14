// Shared uniforms and shader code. Every material in the room ends in finish(),
// so exposure, tone curve and dither are the same everywhere.
import * as THREE from 'three';

const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });

// One object, shared by reference: changing a value here changes every material.
export const U = {
  uTime: { value: 0 },
  uExposure: { value: 1 },
  uZenith: v3(), uHigh: v3(), uMid: v3(), uLow: v3(), uHorizon: v3(), uHaze: v3(),
  uSunDir: v3(0.74, -0.085, 0.66),        // direction the last sunlight travels
  gSky: v3(1, 1, 1), gSun: v3(1, 1, 1), gLamp: v3(1, 1, 1), gScreen: v3(0, 0, 0),
  uLampPos: v3(), uLampColor: v3(1, 0.5, 0.19),
  uFly: { value: 0 },                      // 0 in the room, 1 inside the screen
};

export const COMMON = /* glsl */`
uniform float uTime, uExposure, uFly;
uniform vec3 uZenith, uHigh, uMid, uLow, uHorizon, uHaze, uSunDir;
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(hash21(i), hash21(i + vec2(1,0)), f.x), mix(hash21(i + vec2(0,1)), hash21(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.; a *= .5; } return s; }

// The dusk gradient: gold at the horizon, red-orange, then blue. d is a unit direction, y up.
vec3 skyColor(vec3 d){
  float e = max(d.y, 0.);
  vec3 c = mix(uHorizon, uLow, smoothstep(0.0, 0.045, e));
  c = mix(c, uMid, smoothstep(0.025, 0.10, e));
  c = mix(c, uHigh, smoothstep(0.065, 0.19, e));
  c = mix(c, uZenith, smoothstep(0.15, 0.55, e));
  float a = dot(normalize(d.xz + 1e-5), normalize(-uSunDir.xz));
  c *= 1.0 + 1.1 * pow(max(a, 0.), 6.0) * exp(-e * 7.0);
  c *= mix(0.62, 1.0, smoothstep(-1.0, 0.6, a));
  return c;
}
vec3 finish(vec3 c){
  c *= uExposure;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  return c + (hash21(gl_FragCoord.xy) - .5) / 255.;
}
`;
