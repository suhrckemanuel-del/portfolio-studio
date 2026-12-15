// The monitor. Its screen is a real web page (os/index.html in an iframe), never a texture.
//
// How it works: the iframe sits BEHIND the WebGL canvas and is placed in 3D with CSS transforms
// (CSS3DRenderer). The screen mesh draws transparent pixels, so the canvas has a hole exactly
// where the screen is and the page shows through, hidden correctly by anything in front of it.
// The iframe is always laid out at the size of the window. The monitor is scaled in height so
// the screen has the window's proportions. When the camera arrives, the page fills the window
// pixel for pixel, the 3D transform is switched off and the page takes input directly.
import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import { U } from './glsl.js';

const INSET = 0.996;            // the page is a hair smaller than the glass, like a real panel
const MIN_ASPECT = 1.3, MAX_ASPECT = 2.7;
// The page's 3D scene runs in millimetres. The browser composes CSS 3D transforms in 32-bit floats; in
// metres, next to a perspective of some 1800 px, that costs a fixed ~0.04 mm of depth, which is 0.14 px
// at the edge of the small laptop screen. In millimetres the error is a thousand times smaller.
const MM = 1000;
export const T_ON = 2.0;        // seconds after load when the monitor switches on

export class Monitor {
  // hinge: keep the bottom edge of the head in place when it is scaled (the laptop lid on its hinge)
  constructor({ head, screen, layer, src, title = 'Website', hinge = false }) {
    this.head = head; this.mesh = screen; this.layer = layer;
    this.hinge = hinge ? { pos: head.position.clone(), up: new THREE.Vector3(0, 1, 0).applyQuaternion(head.quaternion) } : null;
    if (hinge) { head.geometry.computeBoundingBox(); this.hinge.bottom = head.geometry.boundingBox.min.y; }
    screen.geometry.computeBoundingBox();
    const bb = screen.geometry.boundingBox;
    this.w = bb.max.x - bb.min.x; this.h = bb.max.y - bb.min.y;
    // The glass is curved, the page is flat. The page sits at the depth of the screen's left and right
    // edges, and the curve flattens out (uFlat, uFly) while the camera flies in.
    const sag = bb.max.z - bb.min.z, half = this.w / 2;
    this.zPlane = bb.max.z;
    // a flat screen gets a radius so large that the curve is zero
    this.flat = sag > 1e-5 ? new THREE.Vector2((half * half + sag * sag) / (2 * sag), sag) : new THREE.Vector2(1000, 0);
    this.inside = false; this.exact = true;

    screen.material = new THREE.ShaderMaterial({
      uniforms: { uOpen: { value: new THREE.Vector2(0, 0) }, uFlash: { value: 0 }, uVeil: { value: 1 },
                  uHalf: { value: new THREE.Vector2(this.w / 2, this.h / 2) }, uFly: U.uFly, uFlat: { value: this.flat } },
      blending: THREE.NoBlending,
      vertexShader: /* glsl */`uniform vec2 uHalf, uFlat; uniform float uFly; varying vec2 vP; void main(){ vP = position.xy / uHalf;
        vec3 p = position; p.z += (uFlat.y - (uFlat.x - sqrt(max(uFlat.x * uFlat.x - p.x * p.x, 0.)))) * uFly;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      // Output is premultiplied: rgb is light added on top of the page, alpha is how much of the page is covered.
      fragmentShader: /* glsl */`uniform vec2 uOpen; uniform float uFlash, uVeil, uFly; varying vec2 vP;
        void main(){
          float inside = smoothstep(uOpen.x, uOpen.x - 0.03, abs(vP.x)) * smoothstep(uOpen.y, uOpen.y - 0.02, abs(vP.y));
          float line = exp(-abs(vP.y) / max(uOpen.y, 0.004) * 1.2);
          vec3 glow = vec3(0.72, 0.84, 1.0) * uFlash * inside * mix(1., line, 0.5);
          float cover = 1. - inside * (1. - uVeil);
          gl_FragColor = vec4(glow * (1. - uFly), cover);
        }`,
    });

    this.frame = document.createElement('iframe');
    this.frame.src = src; this.frame.title = title; this.frame.tabIndex = -1;
    this.frame.setAttribute('scrolling', 'no');
    this.css = new CSS3DRenderer({ element: layer });
    this.cssScene = new THREE.Scene();
    this.obj = new CSS3DObject(this.frame);
    this.frame.style.pointerEvents = 'none';
    this.cssScene.add(this.obj);
    this.cssCamera = new THREE.PerspectiveCamera();
  }

  // Call on every window size change.
  resize(W, H) {
    this.W = W; this.H = H;
    const aspect = W / H, a = Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, aspect));
    this.exact = a === aspect;
    this.head.scale.y = (this.w / a) / this.h;
    if (this.hinge) this.head.position.copy(this.hinge.pos).addScaledVector(this.hinge.up, this.hinge.bottom * (1 - this.head.scale.y));
    this.head.updateMatrixWorld(true);
    this.css.setSize(W, H);
    this.frame.style.width = W + 'px'; this.frame.style.height = H + 'px';
    const s = this.w * INSET / W;
    this.planeH = s * H;
    this.center = new THREE.Vector3(0, 0, this.zPlane).applyMatrix4(this.head.matrixWorld);
    this.head.getWorldQuaternion(this.obj.quaternion);
    this.obj.position.copy(this.center).multiplyScalar(MM);
    this.obj.scale.setScalar(s * MM);
    this.obj.updateMatrixWorld();
    this.normal = new THREE.Vector3(0, 0, 1).applyQuaternion(this.obj.quaternion);
  }

  // Where the camera must be for the page to fill the window exactly.
  pose(fov) {
    const d = (this.planeH / 2) / Math.tan(fov * Math.PI / 360);
    return { pos: this.center.clone().addScaledVector(this.normal, d).toArray(), target: this.center.toArray(), fov, drift: 0, free: 0 };
  }

  // The tube switching on. t is seconds since load. Returns how much light the screen gives (0..1).
  power(t) {
    const u = this.mesh.material.uniforms, x = t - T_ON;
    const cl = v => Math.min(1, Math.max(0, v));
    if (x <= 0) { u.uOpen.value.set(0, 0); u.uFlash.value = 0; u.uVeil.value = 1; return 0; }
    const a = cl(x / 0.13), b = cl((x - 0.13) / 0.24), c = cl((x - 0.34) / 0.85);
    const eo = k => 1 - Math.pow(1 - k, 3);
    // two short dips after the picture arrives, like a tube settling
    const dip = (x > 0.62 && x < 0.67 ? 0.75 : 0) + (x > 0.80 && x < 0.83 ? 0.45 : 0) + (x > 1.02 && x < 1.04 ? 0.25 : 0);
    u.uOpen.value.set(eo(a) * 1.06, 0.010 + eo(b) * 1.06);
    u.uFlash.value = (1 - c * c) * 1.35 * (0.45 + 0.55 * a);
    u.uVeil.value = cl(1 - eo(c) + dip);
    return cl((0.25 * a + 0.35 * b + 0.4 * c) * (1 - dip * 0.8) + (1 - c) * b * 0.5);
  }

  render(camera) {
    if (this.inside) return;
    const c = this.cssCamera;
    c.copy(camera, false); c.position.multiplyScalar(MM); c.updateMatrixWorld();
    this.css.render(this.cssScene, c);
  }

  // The camera has arrived: drop the 3D transform, let the page take input.
  enter() { this.inside = true; this.layer.classList.add('inside'); this.frame.style.pointerEvents = 'auto'; this.frame.tabIndex = 0; this.frame.focus(); }
  leave() { this.inside = false; this.layer.classList.remove('inside'); this.frame.style.pointerEvents = 'none'; this.frame.tabIndex = -1; this.frame.blur(); }
}
