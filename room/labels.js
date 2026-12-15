// Name tags for the shelf: one HTML tag per project under its compartment, and in the wide shot,
// where the compartments are small, one tag above the shelf that says how many projects it holds.
// All text comes from content/projects.json (code and title). Tags are HTML, not textures, so they
// stay sharp at every size. They are drawn only after the site's fonts have loaded.
import * as THREE from 'three';

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const countWord = n => (n < WORDS.length ? WORDS[n] : String(n));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// in the slot's frame: x along the shelf, y up, z out of the compartment towards the room
const UNDER = new THREE.Vector3(0, -0.03, 0.15);       // just under the board's front edge
const HALF = 0.275;                                    // half a compartment
const ABOVE = new THREE.Vector3(0, 0.6, 0.14);         // above the top board

export class Labels {
  // layer: element inside #ui.  shelf: the Shelf.  open(item): opens the card.
  constructor(layer, shelf, open) {
    this.layer = layer;
    this.tags = [];
    this.v = new THREE.Vector3(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
    for (const item of shelf.items) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'tag ' + (item.index % 2 ? 'warm' : 'cool');
      const code = document.createElement('span'), title = document.createElement('span');
      code.className = 'tag-code'; title.className = 'tag-title';
      code.textContent = item.project.code || '';
      title.textContent = item.project.title || item.project.id;
      el.append(code, title);
      el.setAttribute('aria-label', [item.project.code, item.project.title || item.project.id].filter(Boolean).join(' '));
      el.addEventListener('click', () => open(item));
      el.item = item;
      layer.append(el);
      this.tags.push({ el, item, x: NaN, y: NaN, o: -1, on: false,
        at: this.local(item, UNDER), l: this.local(item, new THREE.Vector3(-HALF, 0, 0.14)), r: this.local(item, new THREE.Vector3(HALF, 0, 0.14)) });
    }
    // the shelf tag: above the middle of the shelf, its size measured on the first compartment
    const n = shelf.items.length;
    this.count = null;
    if (n) {
      const el = document.createElement('p');
      el.className = 'tag shelf-count';
      el.textContent = cap(countWord(n)) + (n === 1 ? ' project' : ' projects');
      layer.append(el);
      const mid = new THREE.Vector3();
      for (const it of shelf.items) mid.add(this.local(it, ABOVE));
      mid.divideScalar(n);
      this.count = { el, x: NaN, y: NaN, o: -1, at: mid, l: this.tags[0].l, r: this.tags[0].r };
    }
    this.ready = false;
    const fonts = document.fonts;
    Promise.all([fonts.load('500 14px "Instrument Sans"'), fonts.load('500 12px "IBM Plex Mono"')])
      .catch(() => {}).then(() => fonts.ready).then(() => { this.ready = true; layer.classList.add('ready'); });
  }
  local(item, v) { return v.clone().applyQuaternion(item.quat).add(item.base); }
  // the shelf item whose tag is under a pointer target, or null
  itemOf(target) { return target?.closest?.('.tag')?.item || null; }
  // the anchor on screen, and the projected width of a compartment in pixels
  place(t, camera, W, H) {
    const p = this.v.copy(t.at).project(camera);
    const a = this.a.copy(t.l).project(camera), b = this.b.copy(t.r).project(camera);
    const behind = p.z > 1 || a.z > 1 || b.z > 1;
    return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, w: Math.hypot((b.x - a.x) * W / 2, (b.y - a.y) * H / 2), behind };
  }
  set(t, x, y, o) {
    // written as "not close" so that it is also true while t.x is still NaN
    if (!(Math.abs(x - t.x) <= 0.2 && Math.abs(y - t.y) <= 0.2)) { t.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; t.x = x; t.y = y; }
    o = Math.round(o * 50) / 50;
    if (o !== t.o) {
      t.el.style.opacity = o;
      t.el.style.visibility = o > 0 ? '' : 'hidden';    // a hidden tag takes no click and no focus
      t.o = o;
    }
  }
  update(camera, mode) {
    if (!this.ready) return;
    camera.updateMatrixWorld();
    const W = innerWidth, H = innerHeight, room = mode === 'room';
    for (const t of this.tags) {
      const s = this.place(t, camera, W, H);
      const inView = !s.behind && s.x > -40 && s.x < W + 40 && s.y > -20 && s.y < H + 20;
      this.set(t, s.x, s.y, room && inView ? smooth(118, 150, s.w) : 0);
      const mw = Math.max(90, Math.round(s.w - 10));      // never wider than its compartment
      if (mw !== t.mw) { t.el.style.maxWidth = mw + 'px'; t.mw = mw; }
      const on = t.item.want > 0.5;
      if (on !== t.on) { t.el.classList.toggle('on', on); t.on = on; }
    }
    if (this.count) {
      const s = this.place(this.count, camera, W, H);
      const inView = !s.behind && s.x > 0 && s.x < W && s.y > 0 && s.y < H;
      this.set(this.count, s.x, s.y, room && inView ? 1 - smooth(70, 118, s.w) : 0);
    }
  }
}
