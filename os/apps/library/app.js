// Library: what the owner has learned and taught (courses, notes, models), listed by topic, and a
// reader for one item. The items are the entries of content/projects.json with kind "library"
// (content/README.md). With none, the page says so plainly. Every word about an item comes from content/.
import { markdown } from '../../lib/markdown.js';
import { LEVELS } from '../../lib/pieces.js';

const sheet = document.createElement('link');
sheet.rel = 'stylesheet';
sheet.href = new URL('./app.css', import.meta.url).href;
document.head.append(sheet);

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const web = href => typeof href === 'string' && /^https:/i.test(href);

export default {
  id: 'library',
  title: 'Library',
  icon: '<svg viewBox="0 0 24 24"><path d="M5 4.5v15M9 4.5v15"/><path class="a" d="M13 5.2l4.2-1 3 14.6-4.2 1z"/></svg>',

  open(win, content, os) {
    const items = (content.projects || []).filter(p => p.kind === 'library' && p.library);
    const root = el('article', 'sheet library');
    win.append(root);

    const link = (id, cls) => {
      const a = el('a', cls);
      a.href = '#library' + (id ? '/' + id : '');
      a.addEventListener('click', e => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); show(id, true); });
      return a;
    };

    function index() {
      const inner = el('div', 'sheet-in lib-in');
      const head = el('header', 'lib-head');
      const h = el('h1', null, 'Library');
      h.tabIndex = -1; h.dataset.focus = '';
      head.append(h, el('p', 'label', String(items.length).padStart(2, '0') + (items.length === 1 ? ' item' : ' items')));
      inner.append(head);
      inner.append(el('p', 'lead', 'Courses, notes and models, sorted by topic.'));

      if (!items.length) {
        // the shape of the list to come: its columns, and one quiet line where the rows will stand
        const empty = el('div', 'lib-empty');
        const cols = el('div', 'lib-row lib-cols');
        cols.setAttribute('aria-hidden', 'true');
        for (const c of ['Title', 'Format and level', 'Year']) cols.append(el('span', null, c));
        empty.append(cols, el('p', 'lib-none', 'Nothing is published here yet.'));
        const actions = el('div', 'actions');
        if (os.has('cases')) {
          const b = el('button', 'btn main', 'See the case studies'); b.type = 'button';
          b.addEventListener('click', () => os.open('cases'));
          actions.append(b);
        }
        empty.append(actions);
        inner.append(empty);
        return inner;
      }

      // one group per topic, in the order the topics first appear; inside a group, by level
      const topics = new Map();
      for (const p of items) { const t = p.library.topic || 'Other'; if (!topics.has(t)) topics.set(t, []); topics.get(t).push(p); }
      for (const [topic, list] of topics) {
        const sec = el('section', 'lib-topic');
        sec.append(el('h2', 'label', topic));
        const ol = el('ol', 'lib-rows');
        list.sort((a, b) => LEVELS.indexOf(a.library.level) - LEVELS.indexOf(b.library.level));
        for (const p of list) {
          const li = el('li'), a = link(p.id, 'lib-row');
          a.append(el('span', 'lib-title', p.title || p.id),
            el('span', 'lib-meta', [cap(p.library.format), cap(p.library.level)].filter(Boolean).join(' · ')),
            el('span', 'lib-year', p.year || ''));
          li.append(a); ol.append(li);
        }
        sec.append(ol); inner.append(sec);
      }
      return inner;
    }

    function reader(p) {
      const L = p.library, inner = el('div', 'sheet-in');
      const back = link('', 'lib-back'); back.textContent = 'All of the library';
      const h = el('h1', null, p.title || p.id);
      h.tabIndex = -1; h.dataset.focus = '';
      inner.append(back, el('p', 'label', [L.topic, cap(L.format)].filter(Boolean).join(' · ')), h);
      if (p.summary) inner.append(el('p', 'lead', p.summary));
      const facts = el('dl', 'facts');
      for (const [k, v] of [['Topic', L.topic], ['Level', cap(L.level)], ['Format', cap(L.format)], ['Year', p.year]]) {
        if (!v) continue;
        const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); facts.append(d);
      }
      inner.append(facts);
      const actions = el('div', 'actions');
      if (L.file) { const a = el('a', 'btn main', 'Download the ' + (L.format || 'file')); a.href = os.url(L.file); a.download = ''; actions.append(a); }
      if (web(L.url)) { const a = el('a', 'btn', 'Open the ' + (L.format || 'source')); a.href = L.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; actions.append(a); }
      if (actions.children.length) inner.append(actions);
      if (L.notes) {
        const body = el('div', 'prose numbered');
        inner.append(body);
        fetch(os.url(L.notes)).then(r => { if (!r.ok) throw new Error(L.notes + ' ' + r.status); return r.text(); })
          .then(t => { if (body.isConnected) body.append(markdown(t, os.url(L.notes))); })
          .catch(() => body.append(el('p', 'quiet', 'The notes could not be loaded.')));
      }
      return inner;
    }

    function show(id, byHand) {
      const p = items.find(x => x.id === id);
      root.replaceChildren(p ? reader(p) : index());
      root.scrollTop = 0;
      os.setArg(p ? p.id : '');
      os.setTitle(p ? p.title : 'Library');
      if (byHand) root.querySelector('[data-focus]')?.focus({ preventScroll: true });
    }

    os.onArg(id => show(id));
    show(os.arg);
  },
};
