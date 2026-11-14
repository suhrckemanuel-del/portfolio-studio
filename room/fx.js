// The few live effects inside the room: the reflection in the glass wall,
// dust in the lamp light and a soft halo around the lamp.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { U, COMMON } from './glsl.js';

// A faint, true reflection of the room in the glass. `pane` is the glass mesh from the glTF.
export function buildGlass(pane, scene) {
  pane.geometry.computeBoundingBox();
  const bb = pane.geometry.boundingBox.clone().applyMatrix4(pane.matrixWorld);
  const size = bb.getSize(new THREE.Vector3()), mid = bb.getCenter(new THREE.Vector3());
  const glass = new Reflector(new THREE.PlaneGeometry(size.x, size.y), {
    textureWidth: 1024, textureHeight: 512, clipBias: 0.003, multisample: 4,
    shader: {
      name: 'GlassShader',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uFly: U.uFly },
      vertexShader: /* glsl */`uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
        void main(){ vUv = textureMatrix * vec4(position, 1.); vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */`uniform sampler2D tDiffuse; uniform float uFly; varying vec4 vUv; varying vec3 vW;
        void main(){
          vec3 r = texture2DProj(tDiffuse, vUv).rgb;
          vec3 V = normalize(cameraPosition - vW);
          float F = 0.045 + 0.955 * pow(1. - abs(V.z), 5.);
          r = min(r * r, vec3(0.40));                  // roughly back to linear, keeps the bright parts, no glare
          gl_FragColor = vec4(r * (0.5 + 2.2 * F) * 0.24, 1.);
        }`,
    },
  });
  glass.material.transparent = true;
  Object.assign(glass.material, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  glass.material.depthWrite = false;
  glass.position.copy(mid);
  glass.position.z += 0.004;
  glass.renderOrder = 5;
  glass.name = 'glass-reflection';
  scene.add(glass);
  return glass;
}

// Dust that only shows where the lamp lights it.
export function buildDust(scene, lampPos) {
  const n = 150, p = new Float32Array(n * 3), s = new Float32Array(n * 4);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const r = 0.12 + 0.85 * Math.pow(rnd(), 0.8), a = rnd() * Math.PI * 2, e = (rnd() - 0.35) * 1.4;
    p.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r * 0.8, Math.sin(a) * Math.cos(e) * r], i * 3);
    s.set([rnd() * 6.28, 0.3 + rnd() * 0.7, rnd(), rnd()], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(s, 4));
  const dust = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { ...U, uScale: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`uniform float uTime, uScale; attribute vec4 aSeed; varying float vB;
      void main(){
        vec3 p = position;
        float t = uTime * 0.05 * aSeed.y;
        p += vec3(sin(t * 3.1 + aSeed.x), sin(t * 2.3 + aSeed.x * 1.7) + t * 0.6, cos(t * 2.7 + aSeed.x * 0.6)) * 0.07;
        p.y = mod(p.y + 0.45, 1.25) - 0.45;
        float d = length(p);
        vB = exp(-d * d / 0.11) * (0.35 + 0.65 * aSeed.z) * smoothstep(0.09, 0.16, d)
           * (0.75 + 0.25 * sin(uTime * 1.3 * aSeed.y + aSeed.x * 9.));
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uScale * (0.8 + aSeed.w * 1.0) * 2.9 / max(-mv.z, 0.4);
      }`,
    // dust fades out during the flight into the screen, so nothing sits on the page at arrival
    fragmentShader: /* glsl */`uniform vec3 uLampColor, gLamp; uniform float uFly; varying float vB;
      void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., 0.2, r);
        gl_FragColor = vec4((uLampColor * 0.85 + 0.15) * a * vB * 2.2 * (1. - uFly), 1.); }`,
  }));
  dust.position.copy(lampPos);
  dust.frustumCulled = false; dust.renderOrder = 3; dust.name = 'dust';
  scene.add(dust);
  return dust;
}

// A soft halo so the lamp glows without any post-processing.
export function buildHalo(scene, lampPos) {
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { ...U },
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv - .5;
      vec4 mv = viewMatrix * modelMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * 1.5; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`uniform vec3 uLampColor, gLamp; uniform float uFly; varying vec2 vUv;
      void main(){ float r = length(vUv) * 2.; float a = pow(max(1. - r, 0.), 3.2) * 0.10 + exp(-r * r * 60.) * 0.16;
        gl_FragColor = vec4(uLampColor * a * 5.0 * (1. - uFly), 1.); }`,
  }));
  halo.position.copy(lampPos); halo.frustumCulled = false; halo.renderOrder = 4; halo.name = 'halo';
  scene.add(halo);
  return halo;
}
