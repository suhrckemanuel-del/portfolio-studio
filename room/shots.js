// Camera shots and the director that moves between them.
// Every position the camera can take is listed here. The visitor never steers freely:
// the mouse only adds a small, limited parallax on top of the current shot.
import * as THREE from 'three';

// pos and target in metres (x right, y up, z towards the back of the room; the glass wall is at z = -3.5).
// fov is vertical, in degrees. drift scales the idle movement and the mouse parallax.
export const SHOTS = {
  // the wide shot takes in the desk, the window, the shelf and the bookcase behind the armchair
  wide:   { pos: [-2.95, 1.50, 3.76], target: [1.35, 1.12, -2.05], fov: 44, drift: 1.0 },
  desk:   { pos: [-2.25, 1.36, -0.25], target: [-1.25, 1.02, -2.5], fov: 37, drift: 0.55 },
  shelf:  { pos: [1.2, 1.42, -0.6], target: [4.5, 1.25, -1.5], fov: 38, drift: 0.6 },
  case:   { pos: [0.95, 1.32, -0.35], target: [4.4, 1.05, 1.25], fov: 44, drift: 0.5 },
  narrow: { pos: [-1.55, 1.30, 1.3], target: [-1.3, 1.02, -2.5], fov: 50, drift: 0.5 },
};

// Close shot of one shelf object. The object sits left of centre, the card goes on the right.
export function objectShot(slotPos) {
  return {
    pos: [slotPos.x - 2.35, slotPos.y + 0.27, slotPos.z + 0.38],
    target: [slotPos.x, slotPos.y + 0.15, slotPos.z + 0.44], fov: 30, drift: 0.22,
  };
}

export const ease = {
  inOut: k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  out: k => 1 - Math.pow(1 - k, 3),
  // Slow start, long soft landing: used for the flight into the screen.
  // Two power curves joined at k = 0.4 with the same speed on both sides, exact at 0 and 1.
  land: k => (k < 0.4 ? 0.42 * Math.pow(k / 0.4, 2.4) : 1 - 0.58 * Math.pow((1 - k) / 0.6, 2.607)),
};

const toPose = s => ({
  pos: new THREE.Vector3().fromArray(s.pos), target: new THREE.Vector3().fromArray(s.target),
  fov: s.fov, drift: s.drift ?? 0, free: s.free ?? 1,
});
const lerp = (a, b, k) => a + (b - a) * k;

export class Director {
  constructor(camera) {
    this.camera = camera;
    this.cur = toPose(SHOTS.wide);
    this.from = null; this.to = null; this.k = 1; this.dur = 1; this.fn = ease.inOut; this.done = null;
    this.mouse = new THREE.Vector2(); this.smooth = new THREE.Vector2();
    this.opening = true;            // slow push-in on the first shot
    this.calm = false;              // reduced motion: no drift, no parallax, no push-in (set by main.js)
    this.progress = 1;
  }
  jump(shot) { this.cur = toPose(shot); this.to = null; this.k = 1; }
  // Move to a shot in `seconds`. Resolves when the camera has arrived.
  go(shot, seconds = 2.2, fn = ease.inOut) {
    this.from = { pos: this.cur.pos.clone(), target: this.cur.target.clone(), fov: this.cur.fov, drift: this.cur.drift, free: this.cur.free };
    this.to = toPose(shot); this.k = 0; this.dur = seconds; this.fn = fn; this.opening = false;
    if (this.done) this.done();
    return new Promise(r => { this.done = r; });
  }
  update(dt, t) {
    if (this.to) {
      this.k = Math.min(1, this.k + dt / this.dur);
      const e = this.fn(this.k), a = this.from, b = this.to;
      this.cur.pos.lerpVectors(a.pos, b.pos, e);
      this.cur.target.lerpVectors(a.target, b.target, e);
      // interpolate the field of view on its tangent so the zoom feels even
      const ta = Math.tan(a.fov * Math.PI / 360), tb = Math.tan(b.fov * Math.PI / 360);
      this.cur.fov = Math.atan(lerp(ta, tb, e)) * 360 / Math.PI;
      this.cur.drift = lerp(a.drift, b.drift, e);
      this.cur.free = lerp(a.free, b.free, e);
      this.progress = e;
      if (this.k >= 1) { this.cur = this.to; this.to = null; const d = this.done; this.done = null; if (d) d(); }
    }
    const c = this.cur, cam = this.camera;
    this.smooth.lerp(this.mouse, 1 - Math.exp(-dt * 2.6));
    const fwd = new THREE.Vector3().subVectors(c.target, c.pos).normalize();
    const right = new THREE.Vector3().crossVectors(fwd, cam.up).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd);
    const amp = this.calm ? 0 : c.drift * c.free;
    const dx = Math.sin(t * 0.115) * 0.10 + Math.sin(t * 0.047 + 2.0) * 0.05 + this.smooth.x * 0.20;
    const dy = Math.sin(t * 0.083 + 1.3) * 0.030 - this.smooth.y * 0.08;
    let dz = Math.sin(t * 0.06 + 0.5) * 0.06;
    if (this.opening && !this.calm) dz -= (1 - ease.out(Math.min(1, t / 11))) * 0.75;
    cam.position.copy(c.pos).addScaledVector(right, dx * amp).addScaledVector(up, dy * amp).addScaledVector(fwd, dz * amp);
    cam.up.set(0, 1, 0);
    cam.lookAt(new THREE.Vector3().copy(c.target).addScaledVector(right, dx * amp * 0.22).addScaledVector(up, dy * amp * 0.2));
    if (cam.fov !== c.fov) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }
}
