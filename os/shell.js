// The site shell: loads the content and the programs, draws the index (statement and work list),
// opens one page at a time over it, and talks to the room. Programs live in os/apps/<id>/ and are
// listed in os/apps/apps.json; each one is a page of the site. Read os/README.md first.
import { siteAddress, isWork, textOf } from './lib/pieces.js';
const ROOT = new URL('../', import.meta.url);            // the site root, one level above os/
const embedded = window.parent !== window;               // true when shown on the monitor in the room
const html = document.documentElement;
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

const apps = new Map();     // id -> program
const waiting = [];         // requests that arrived before the programs had loaded
let ready = false;
let shown = null;           // the open page: { app, arg, onArg, onClose }, or null for the index

// Standing alone, the visitor is always "inside". On the monitor, the room says when the camera arrives.
html.dataset.inside = embedded ? 'false' : 'true';
html.dataset.windows = '0';
html.classList.toggle('embedded', embedded);

// ------------------------------------------------------------------ the link to the room
// Room to site: { type: 'studio:inside', inside }  and  { type: 'studio:open', app, arg }.
// Site to room: { type: 'studio:leave' }.
addEventListener('message', e => {
  if (e.source !== window.parent || e.origin !== location.origin) return;
  const m = e.data;
  if (!m || typeof m !== 'object') return;
  if (m.type === 'studio:inside') {
    html.dataset.inside = m.inside ? 'true' : 'false';
    if (m.inside) takeFocus(); else glow.rest();
  }
  if (m.type === 'studio:open') request(String(m.app || ''), m.arg == null ? '' : String(m.arg));
});
function request(id, arg) { if (ready) open(id, arg); else waiting.push([id, arg]); }
const inside = () => html.dataset.inside === 'true';

// ------------------------------------------------------------------ pages
const layer = $('page');

// Opens a program as the page, or tells the open one what to show. `arg` is a string, may be empty.
function open(id, arg = '') {
  const app = apps.get(id);
  if (!app) return null;
  if (shown && shown.app === app) {
    if (shown.arg !== arg) { shown.arg = arg; shown.onArg.forEach(fn => fn(arg)); sync(); }
    return shown;
  }
  closePage(true);
  const body = el('div', 'page-body');
  body.dataset.app = app.id;
  const p = { app, body, arg, onArg: [], onClose: [] };
  shown = p;
  layer.replaceChildren(body);
  layer.hidden = false;
  layer.setAttribute('aria-label', app.title);
  // the page fades in, but only while the visitor is inside: seen from the room nothing moves
  layer.classList.toggle('arrive', inside());
  // What a program gets as its third argument.
  const os = {
    arg,                                               // what to show first, '' for the start view
    onArg(fn) { p.onArg.push(fn); },                   // called when the program is asked to show something else
    setArg(a) { p.arg = a || ''; sync(); },            // say what is shown now: the address becomes #<id>/<arg>
    setTitle(t) { document.title = [t || app.title, content.profile.name].filter(Boolean).join(' · '); },
    open(otherId, a) { return !!open(otherId, a); },   // open another program
    has(otherId) { return apps.has(otherId); },        // is a program with this id registered
    url(path) { return new URL(path, ROOT).href; },    // address of a file, given relative to the site root
    onClose(fn) { p.onClose.push(fn); },
  };
  try { app.open(body, content, os); } catch (err) { console.error(err); }
  sync();
  takeFocus();
  return p;
}
function closePage(quiet) {
  if (!shown) return;
  const p = shown;
  shown = null;
  p.onClose.forEach(fn => { try { fn(); } catch (err) { console.error(err); } });
  layer.replaceChildren();
  layer.hidden = true;
  if (!quiet) { sync(); $('bar-name').focus({ preventScroll: true }); }
}
// The keyboard goes to the page only while the visitor is inside. Seen from the room, the room keeps it.
function takeFocus() {
  if (!inside() || !shown) return;
  const f = layer.querySelector('[data-focus]');
  if (f && !layer.contains(document.activeElement)) f.focus({ preventScroll: true });
}
// The marks in the menu, the title and the address follow the open page.
function sync() {
  for (const a of document.querySelectorAll('#bar-apps [data-app]')) a.classList.toggle('on', (shown ? shown.app.id : '') === a.dataset.app);
  html.dataset.windows = shown ? '1' : '0';
  if (!shown) document.title = [content.profile.name, 'Portfolio'].filter(Boolean).join(' · ');
  const hash = shown ? '#' + shown.app.id + (shown.arg ? '/' + shown.arg : '') : '';
  if (location.hash !== hash) history.replaceState(null, '', hash || location.pathname + location.search);
}

// Escape closes the open page. On the index it leaves to the room.
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  if (shown) { closePage(); e.preventDefault(); }
  else if (embedded) window.parent.postMessage({ type: 'studio:leave' }, location.origin);
});

// ------------------------------------------------------------------ the address: #<program>/<argument>
function route() {
  let h = '';
  try { h = decodeURIComponent(location.hash.slice(1)); } catch { /* a malformed address names nothing */ }
  if (!h) { closePage(); return; }
  const cut = h.indexOf('/'), id = cut < 0 ? h : h.slice(0, cut), arg = cut < 0 ? '' : h.slice(cut + 1);
  if (shown && shown.app.id === id && shown.arg === arg) return;
  if (!open(id, arg)) sync();
}
addEventListener('hashchange', route);

// ------------------------------------------------------------------ the glow behind the statement
// A soft warm light. It rests in one place while the room looks at the screen, and drifts after
// the pointer only while the visitor is inside. It never moves on its own.
const glow = (() => {
  const g = $('glow');
  let tx = 0, ty = 0, x = 0, y = 0, run = false;
  const home = () => [innerWidth * 0.62 - g.offsetWidth / 2, innerHeight * 0.38 - g.offsetHeight / 2];
  const put = () => { g.style.transform = `translate(${x}px, ${y}px)`; };
  const step = () => {
    x += (tx - x) * 0.035; y += (ty - y) * 0.035; put();
    if (Math.abs(tx - x) + Math.abs(ty - y) > 0.5 && inside()) requestAnimationFrame(step); else run = false;
  };
  const rest = () => { [x, y] = home(); [tx, ty] = [x, y]; put(); };
  addEventListener('pointermove', e => {
    if (!inside() || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    tx = e.clientX - g.offsetWidth / 2; ty = e.clientY - g.offsetHeight / 2;
    if (!run) { run = true; requestAnimationFrame(step); }
  });
  addEventListener('resize', () => { if (!run) rest(); });
  rest();
  return { rest };
})();

// ------------------------------------------------------------------ start
const getJSON = url => fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
const content = { projects: [], profile: {} };
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const count = n => (n < NUMBERS.length ? NUMBERS[n] : String(n));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// The index: the statement and the list of work, all from content/.
function index() {
  const { profile } = content;
  const projects = content.projects.filter(isWork);      // library items stand in the library, not here
  const name = profile.name || '';
  $('bar-name').textContent = name;
  $('foot-name').textContent = name;
  $('kicker').textContent = 'Portfolio · ' + new Date().getFullYear();
  const lines = [name, ...(profile.focus || [])].filter(Boolean);
  $('statement').replaceChildren(...lines.map((t, i) => {
    const ln = el('span', 'ln');
    if (i > 0) ln.append(el('em', null, '— '));
    ln.append(t);
    return ln;
  }));
  const withCase = projects.filter(p => textOf(p)).length;
  $('sub').textContent = projects.length
    ? `${cap(count(projects.length))} projects` + (withCase ? (withCase === projects.length ? ', each with a case study you can read.' : `, ${count(withCase)} with a case study you can read.`) : '.')
    : '';
  $('count').textContent = String(projects.length).padStart(2, '0') + (projects.length === 1 ? ' project' : ' projects');
  $('rows').replaceChildren(...projects.map((p, i) => {
    const li = el('li');
    const slot = Number(String(p.object?.slot || '').split('-')[1]) || i + 1;
    const addr = siteAddress(p);
    const row = el(addr ? 'a' : 'div', 'row ' + (slot % 2 ? 'warm' : 'cool'));
    if (addr) row.href = '#' + addr;
    row.append(el('span', 'code', p.code || ''), el('span', 'title', p.title || p.id), el('span', 'type', p.type || ''), el('span', 'year', p.year || ''));
    const more = el('span', 'more'), inner = el('span', 'more-in');
    if (p.summary) inner.append(el('span', 'more-text', p.summary));
    const meta = [p.role, (p.stack || []).join(', ')].filter(Boolean).join('  ·  ');
    if (meta) inner.append(el('span', 'more-meta', meta));
    more.append(inner); row.append(more);
    li.append(row);
    return li;
  }));
}

try {
  const [list, projects, profile] = await Promise.all([
    getJSON(new URL('apps/apps.json', import.meta.url)),
    getJSON(new URL('content/projects.json', ROOT)),
    getJSON(new URL('content/profile.json', ROOT)),
  ]);
  // entries marked "draft": true are for the owner to check, shown only with ?drafts (see content/README.md)
  const drafts = new URLSearchParams(location.search).has('drafts');
  content.projects = (projects.projects || []).filter(p => !p.draft || drafts);
  content.profile = profile;
  index();

  const loaded = await Promise.all(list.map(id => import(`./apps/${id}/app.js`)
    .then(m => m.default || m).catch(err => { console.error('Program ' + id + ' did not load.', err); return null; })));
  for (const app of loaded) {
    if (!app || !app.id || typeof app.open !== 'function' || apps.has(app.id)) continue;
    apps.set(app.id, app);
    const a = el('a', 'pill', app.title);
    a.href = '#' + app.id; a.dataset.app = app.id;
    $('bar-apps').append(a);
  }
  // programs may bring their own style sheet: wait for it, so a page never opens unstyled
  await Promise.all([...document.querySelectorAll('link[rel="stylesheet"]')].map(l => l.sheet ? null
    : new Promise(done => { l.addEventListener('load', done); l.addEventListener('error', done); })));
} catch (err) { console.error(err); }

ready = true;
html.classList.add('ready');
route();
sync();
for (const [id, arg] of waiting.splice(0)) open(id, arg);
