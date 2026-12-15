// The desktop shell: loads the content and the programs, draws the icons, manages the windows
// and talks to the room. Programs live in os/apps/<id>/ and are listed in os/apps/apps.json.
// Read os/README.md first.
const ROOT = new URL('../', import.meta.url);            // the site root, one level above os/
const embedded = window.parent !== window;               // true when shown on the monitor in the room
const html = document.documentElement;
const $ = id => document.getElementById(id);

const apps = new Map();     // id -> program
const wins = [];            // open windows, the last one is on top
const waiting = [];         // requests that arrived before the programs had loaded
let ready = false;
let arrived = false;        // has the camera reached the screen once

// Standing alone, the visitor is always "inside". On the monitor, the room says when the camera arrives.
html.dataset.inside = embedded ? 'false' : 'true';
html.dataset.windows = '0';
html.classList.toggle('embedded', embedded);

// ------------------------------------------------------------------ the link to the room
// Room to desktop: { type: 'studio:inside', inside }  and  { type: 'studio:open', app, arg }.
// Desktop to room: { type: 'studio:leave' }.
addEventListener('message', e => {
  if (e.source !== window.parent || e.origin !== location.origin) return;
  const m = e.data;
  if (!m || typeof m !== 'object') return;
  if (m.type === 'studio:inside') {
    html.dataset.inside = m.inside ? 'true' : 'false';
    fitDesk();
    if (m.inside && top()) takeFocus(top());        // a window opened from the room gets the keyboard on arrival
    // the first arrival opens the case studies over the home, unless the room or the address already asked for a window
    if (m.inside && !arrived) { arrived = true; if (!wins.length && !waiting.length && !location.hash) request('cases'); }
  }
  if (m.type === 'studio:open') request(String(m.app || ''), m.arg == null ? '' : String(m.arg));
});
function request(id, arg) { if (ready) open(id, arg); else waiting.push([id, arg]); }

// ------------------------------------------------------------------ windows
const layer = $('windows');
const barHeight = () => $('bar').offsetHeight;
const baseHeight = () => parseFloat(getComputedStyle(html).getPropertyValue('--base')) || 0;
const small = matchMedia('(max-width: 760px), (max-height: 520px)');   // here every window is full size
const top = () => wins[wins.length - 1];

// Opens a program, or brings its window to the front. With `arg` (a string, may be empty) the
// program is also told what to show.
function open(id, arg) {
  const app = apps.get(id);
  if (!app) return null;
  let w = wins.find(x => x.app === app);
  if (w) {
    focus(w);
    if (arg !== undefined) { w.arg = arg; w.onArg.forEach(fn => fn(arg)); sync(); }
    return w;
  }
  const el = document.createElement('section');
  el.className = 'win';
  el.dataset.app = app.id;
  el.dataset.size = app.size || 'regular';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', app.title);
  el.tabIndex = -1;
  el.innerHTML = '<header class="win-bar"><span class="win-glyph" aria-hidden="true"></span><h2 class="win-title"></h2>'
    + '<span class="win-sub"></span><span class="win-space"></span>'
    + '<button type="button" class="win-btn" data-act="max" aria-pressed="false">Full size</button>'
    + '<button type="button" class="win-btn" data-act="close">Close <kbd>Esc</kbd></button></header>'
    + '<div class="win-body"></div>';
  el.querySelector('.win-glyph').innerHTML = app.icon || '';
  el.querySelector('.win-title').textContent = app.title;
  w = { app, el, body: el.querySelector('.win-body'), arg: arg || '', onArg: [], onClose: [], x: 0, y: 0, n: wins.length, moved: false };
  // a window opens with a short move, but only while the visitor is inside: seen from the room nothing moves
  if (html.dataset.inside === 'true') el.classList.add('arrive');
  layer.append(el);
  place(w);
  wins.push(w);
  // a window may grow when its text arrives: keep it centred until the visitor has moved it, and always on the screen
  const watch = new ResizeObserver(() => settle(w));
  watch.observe(el);
  w.onClose.push(() => watch.disconnect());
  // What a program gets as its third argument.
  const os = {
    arg: w.arg,                                        // what to show first, '' for the start view
    onArg(fn) { w.onArg.push(fn); },                   // called when the program is asked to show something else
    setArg(a) { w.arg = a || ''; sync(); },            // say what is shown now: the address becomes #<id>/<arg>
    setTitle(t) { el.querySelector('.win-sub').textContent = t || ''; },
    open(otherId, a) { return !!open(otherId, a); },   // open another program
    has(otherId) { return apps.has(otherId); },        // is a program with this id registered
    url(path) { return siteUrl(path); },               // address of a file, given relative to the site root, or null
    onClose(fn) { w.onClose.push(fn); },
  };
  try { app.open(w.body, content, os); } catch (err) { console.error(err); }
  focus(w);
  return w;
}

// The address of a file of this site. Anything that would leave the site (another host, javascript:, data:) gives null.
function siteUrl(path) {
  try {
    const u = new URL(String(path ?? ''), ROOT);
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.origin === location.origin ? u.href : null;
  } catch { return null; }
}

// First position: centred above the free strip at the bottom, each further window a step down and right.
function place(w) {
  const n = w.n, bar = barHeight();
  const x = (innerWidth - w.el.offsetWidth) / 2 + n * 32;
  const y = bar + Math.max(0, (innerHeight - bar - baseHeight() - w.el.offsetHeight) / 2) + n * 28;
  move(w, x, y);
}
// After a change of size: back to the centre, or, once the visitor has moved the window, only back onto the screen.
function settle(w) {
  if (w.el.classList.contains('max') || small.matches) return;      // full size: the style sheet places it
  if (w.moved) move(w, w.x, w.y); else place(w);
}
// Windows cannot leave the screen.
function move(w, x, y) {
  const bar = barHeight();
  w.x = Math.round(Math.min(Math.max(0, x), Math.max(0, innerWidth - w.el.offsetWidth)));
  w.y = Math.round(Math.min(Math.max(bar, y), Math.max(bar, innerHeight - w.el.offsetHeight)));
  w.el.style.left = w.x + 'px';
  w.el.style.top = w.y + 'px';
}
// The keyboard goes to a window only while the visitor is inside. Seen from the room, the room keeps it.
function takeFocus(w) {
  if (html.dataset.inside === 'true' && !w.el.contains(document.activeElement)) w.el.focus({ preventScroll: true });
}
function focus(w) {
  const i = wins.indexOf(w);
  if (i >= 0 && i !== wins.length - 1) { wins.splice(i, 1); wins.push(w); }
  takeFocus(w);
  sync();
}
function close(w) {
  const i = wins.indexOf(w);
  if (i < 0) return;
  w.onClose.forEach(fn => { try { fn(); } catch (err) { console.error(err); } });
  wins.splice(i, 1);
  w.el.remove();
  const next = top();
  if (next) focus(next);
  else { sync(); document.querySelector(`#icons [data-app="${w.app.id}"]`)?.focus({ preventScroll: true }); }
}
function toggleMax(w) {
  const on = w.el.classList.toggle('max');
  const b = w.el.querySelector('[data-act="max"]');
  b.textContent = on ? 'Smaller' : 'Full size';
  b.setAttribute('aria-pressed', String(on));
  if (!on) settle(w);
}
// Stacking order, the marks in the bar and the address all follow the list of open windows.
function sync() {
  wins.forEach((w, i) => { w.el.style.zIndex = String(10 + i); w.el.classList.toggle('top', i === wins.length - 1); });
  for (const b of document.querySelectorAll('#bar-apps [data-app]')) {
    const w = wins.find(x => x.app.id === b.dataset.app);
    b.classList.toggle('open', !!w);
    b.classList.toggle('front', !!w && w === top());
  }
  html.dataset.windows = String(wins.length);
  const w = top();
  const hash = w ? '#' + w.app.id + (w.arg ? '/' + w.arg : '') : '';
  if (location.hash !== hash) history.replaceState(null, '', hash || location.pathname + location.search);
}

const winOf = node => { const el = node.closest?.('.win'); return el && wins.find(w => w.el === el); };
layer.addEventListener('pointerdown', e => { const w = winOf(e.target); if (w && w !== top()) focus(w); }, true);
layer.addEventListener('focusin', e => { const w = winOf(e.target); if (w && w !== top()) focus(w); });
layer.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'), w = b && winOf(b);
  if (!w) return;
  if (b.dataset.act === 'close') close(w);
  if (b.dataset.act === 'max') toggleMax(w);
});
layer.addEventListener('dblclick', e => {
  const w = winOf(e.target);
  if (w && e.target.closest('.win-bar') && !e.target.closest('button') && !small.matches) toggleMax(w);
});
// Move a window by its title bar.
layer.addEventListener('pointerdown', e => {
  const bar = e.target.closest('.win-bar'), w = bar && winOf(bar);
  if (!w || e.button !== 0 || e.target.closest('button') || small.matches || w.el.classList.contains('max')) return;
  const dx = e.clientX - w.x, dy = e.clientY - w.y;
  bar.setPointerCapture(e.pointerId);
  w.el.classList.add('moving');
  const onMove = ev => { w.moved = true; move(w, ev.clientX - dx, ev.clientY - dy); };
  const onUp = () => {
    w.el.classList.remove('moving');
    bar.removeEventListener('pointermove', onMove);
    bar.removeEventListener('pointerup', onUp);
    bar.removeEventListener('pointercancel', onUp);
  };
  bar.addEventListener('pointermove', onMove);
  bar.addEventListener('pointerup', onUp);
  bar.addEventListener('pointercancel', onUp);
  e.preventDefault();
  takeFocus(w);
});
addEventListener('resize', () => { wins.forEach(settle); fitDesk(); });

// Seen from the room on a tall, narrow window (a phone), the monitor keeps a landscape screen (MIN_ASPECT in
// room/screen.js), so only a band of the page as high as the window width / 1.3 shows on the glass. Until the
// camera arrives, the idle desk is scaled down to fit that band. Inside, it is full size again.
const MIN_ASPECT = 1.3;
function fitDesk() {
  const desk = $('desk');
  desk.style.scale = '';
  if (html.dataset.inside === 'true') return;
  const band = innerWidth / MIN_ASPECT;
  if (band >= innerHeight) return;
  const kids = [...desk.children];      // offsets, not client rects: they ignore the scale and its transition
  const h = Math.max(...kids.map(k => k.offsetTop + k.offsetHeight)) - Math.min(...kids.map(k => k.offsetTop));
  const s = Math.min(1, band * 0.88 / h);
  if (s < 1) { desk.style.transformOrigin = '50% ' + (innerHeight / 2 - desk.offsetTop) + 'px'; desk.style.scale = String(s); }
}

// Escape closes the top window. With no window open it leaves to the room.
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  const w = top();
  if (w) { close(w); e.preventDefault(); }
  else if (embedded) window.parent.postMessage({ type: 'studio:leave' }, location.origin);
});

// ------------------------------------------------------------------ the address: #<program>/<argument>
function route() {
  let h;
  try { h = decodeURIComponent(location.hash.slice(1)); } catch { return; }      // a malformed address is ignored
  if (!h) return;
  const cut = h.indexOf('/'), id = cut < 0 ? h : h.slice(0, cut), arg = cut < 0 ? '' : h.slice(cut + 1);
  const w = top();
  if (w && w.app.id === id && w.arg === arg) return;
  if (!open(id, arg)) sync();
}
addEventListener('hashchange', route);

// ------------------------------------------------------------------ start
const getJSON = url => fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
const content = { projects: [], profile: {} };
const launcher = (app, cls, inner) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = cls; b.dataset.app = app.id;
  b.innerHTML = inner;
  b.querySelector('[data-icon]').innerHTML = app.icon || '';
  b.querySelector('[data-title]').textContent = app.title;
  b.addEventListener('click', () => open(app.id));
  return b;
};

try {
  const [list, projects, profile] = await Promise.all([
    getJSON(new URL('apps/apps.json', import.meta.url)),
    getJSON(new URL('content/projects.json', ROOT)),
    getJSON(new URL('content/profile.json', ROOT)),
  ]);
  content.projects = projects.projects || [];
  content.profile = profile;
  $('name').textContent = $('bar-name').textContent = profile.name || '';
  $('focus').textContent = profile.headline || '';         // the role under the name; the interests are in About
  // the next step under the program icons: the CV when there is one, then the profiles. Empty, the row hides (os.css, #next).
  const web = u => typeof u === 'string' && /^https?:/i.test(u);
  const pill = (label, href) => {
    const a = document.createElement('a');
    a.className = 'btn'; a.textContent = label; a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
    $('next').append(a);
  };
  const cv = typeof profile.cv === 'string' ? profile.cv.trim() : '';      // a web address, or a file in the repo such as content/cv/x.pdf
  if (web(cv) || (/^[\w-][\w./-]*$/.test(cv) && !cv.includes('..'))) pill('CV (PDF)', web(cv) ? cv : new URL(cv, ROOT).href);
  for (const l of profile.links || []) if (l && l.label && web(l.url)) pill(l.label === 'LinkedIn' ? 'Contact on LinkedIn' : l.label, l.url);
  if (profile.name) document.title = profile.name + ' · Desktop';

  const loaded = await Promise.all(list.map(id => import(`./apps/${id}/app.js`)
    .then(m => m.default || m).catch(err => { console.error('Program ' + id + ' did not load.', err); return null; })));
  for (const app of loaded) {
    if (!app || !app.id || typeof app.open !== 'function' || apps.has(app.id)) continue;
    apps.set(app.id, app);
    $('bar-apps').append(launcher(app, 'bar-app', '<span class="glyph" data-icon aria-hidden="true"></span><span data-title></span>'));
    $('icons').append(launcher(app, 'icon', '<span class="icon-tile" data-icon aria-hidden="true"></span><span class="icon-title" data-title></span>'));
  }
  // programs may bring their own style sheet: wait for it, so a window never opens unstyled
  await Promise.all([...document.querySelectorAll('link[rel="stylesheet"]')].map(l => l.sheet ? null
    : new Promise(done => { l.addEventListener('load', done); l.addEventListener('error', done); })));
} catch (err) { console.error(err); }

ready = true;
html.classList.add('ready');
fitDesk();
document.fonts?.ready.then(fitDesk);
route();
for (const [id, arg] of waiting.splice(0)) open(id, arg);
