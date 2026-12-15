// A collection: a list of items grouped by topic, and a reader for one item. The library and the
// teaching hub are both collections (os/apps/library, os/apps/teaching); they differ only in the
// settings passed here. Every word about an item comes from content/projects.json.
import { markdown } from './markdown.js';
import { LEVELS } from './pieces.js';

const sheet = document.createElement('link');
sheet.rel = 'stylesheet';
sheet.href = new URL('../apps/library/app.css', import.meta.url).href;
document.head.append(sheet);

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const web = href => typeof href === 'string' && /^https:/i.test(href);

// id, title, icon: the program.   kind: the entries it lists; field: where their details are.
// lead: one line under the heading.   all: the back link ("All of the library").
// facts(d): extra [label, value] rows for the reader.   note(d): a line under the facts, or ''.
export function collection({ id, title, icon, kind, field, lead, all, facts = () => [], note = () => '' }) {
  return {
    id, title, icon,
    open(win, content, os) {
      const items = (content.projects || []).filter(p => p.kind === kind && p[field]);
      const root = el('article', 'sheet library');
      win.append(root);

      const link = (to, cls) => {
        const a = el('a', cls);
        a.href = '#' + id + (to ? '/' + to : '');
        a.addEventListener('click', e => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); show(to, true); });
        return a;
      };

      function index() {
        const inner = el('div', 'sheet-in lib-in');
        const head = el('header', 'lib-head');
        const h = el('h1', null, title);
        h.tabIndex = -1; h.dataset.focus = '';
        head.append(h, el('p', 'label', String(items.length).padStart(2, '0') + (items.length === 1 ? ' item' : ' items')));
        inner.append(head);
        inner.append(el('p', 'lead', lead));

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
        for (const p of items) { const t = p[field].topic || 'Other'; if (!topics.has(t)) topics.set(t, []); topics.get(t).push(p); }
        for (const [topic, list] of topics) {
          const sec = el('section', 'lib-topic');
          sec.append(el('h2', 'label', topic));
          const ol = el('ol', 'lib-rows');
          list.sort((a, b) => LEVELS.indexOf(a[field].level) - LEVELS.indexOf(b[field].level));
          for (const p of list) {
            const li = el('li'), a = link(p.id, 'lib-row');
            a.append(el('span', 'lib-title', p.title || p.id),
              el('span', 'lib-meta', [cap(p[field].format), cap(p[field].level)].filter(Boolean).join(' · ')),
              el('span', 'lib-year', p.year || ''));
            li.append(a); ol.append(li);
          }
          sec.append(ol); inner.append(sec);
        }
        return inner;
      }

      function reader(p) {
        const D = p[field], inner = el('div', 'sheet-in');
        const back = link('', 'lib-back'); back.textContent = all;
        const h = el('h1', null, p.title || p.id);
        h.tabIndex = -1; h.dataset.focus = '';
        inner.append(back, el('p', 'label', [D.topic, cap(D.format)].filter(Boolean).join(' · ')), h);
        if (p.summary) inner.append(el('p', 'lead', p.summary));
        const dl = el('dl', 'facts');
        for (const [k, v] of [['Topic', D.topic], ['Level', cap(D.level)], ['Format', cap(D.format)], ...facts(D), ['Year', p.year]]) {
          if (!v) continue;
          const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); dl.append(d);
        }
        inner.append(dl);
        const line = note(D);
        if (line) inner.append(el('p', 'quiet lib-note', line));
        const actions = el('div', 'actions');
        if (D.file) { const a = el('a', 'btn main', 'Download the ' + (D.format || 'file')); a.href = os.url(D.file); a.download = ''; actions.append(a); }
        if (web(D.url)) { const a = el('a', 'btn', 'Open the ' + (D.format || 'source')); a.href = D.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; actions.append(a); }
        if (actions.children.length) inner.append(actions);
        if (D.notes) {
          const body = el('div', 'prose numbered');
          inner.append(body);
          fetch(os.url(D.notes)).then(r => { if (!r.ok) throw new Error(D.notes + ' ' + r.status); return r.text(); })
            .then(t => { if (body.isConnected) body.append(markdown(t, os.url(D.notes))); })
            .catch(() => body.append(el('p', 'quiet', 'The notes could not be loaded.')));
        }
        return inner;
      }

      function show(to, byHand) {
        const p = items.find(x => x.id === to);
        root.replaceChildren(p ? reader(p) : index());
        root.scrollTop = 0;
        os.setArg(p ? p.id : '');
        os.setTitle(p ? p.title : title);
        if (byHand) root.querySelector('[data-focus]')?.focus({ preventScroll: true });
      }

      os.onArg(to => show(to));
      show(os.arg);
    },
  };
}
