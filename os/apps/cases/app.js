// Case studies: a list of the case studies, and a reader for any piece of work with a text
// (a case study, a memo, the transcript of a video). Every word shown comes from content/.
import { markdown } from '../../lib/markdown.js';
import { textOf, isWork, programOf } from '../../lib/pieces.js';

const sheet = document.createElement('link');
sheet.rel = 'stylesheet';
sheet.href = new URL('./app.css', import.meta.url).href;
document.head.append(sheet);

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';

export default {
  id: 'cases',
  title: 'Case studies',
  size: 'wide',
  icon: '<svg viewBox="0 0 24 24"><path d="M8.5 3.5h9a2 2 0 0 1 2 2V17"/><rect x="4.5" y="7" width="11.5" height="13.5" rx="2"/><path class="a" d="M7.5 11.2h5.5"/><path d="M7.5 14.2h5.5M7.5 17.2h3"/></svg>',

  open(win, content, os) {
    const readable = (content.projects || []).filter(p => isWork(p) && textOf(p));   // what the reader can show
    const cases = readable.filter(p => p.kind === 'case');                           // what the list shows
    const projects = cases;
    const texts = new Map();            // project id -> promise of its Markdown text
    const root = el('div', 'cases');
    let shown = 0;
    win.append(root);

    // A link to a view. The address works on its own too (os/index.html#cases/<id>).
    const link = (id, cls) => {
      const a = el('a', cls);
      a.href = '#cases' + (id ? '/' + id : '');
      a.addEventListener('click', e => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); show(id, true); });
      return a;
    };
    const text = p => {
      if (!texts.has(p.id)) texts.set(p.id, fetch(os.url(textOf(p))).then(r => { if (!r.ok) throw new Error(textOf(p) + ' ' + r.status); return r.text(); }));
      return texts.get(p.id);
    };

    function index() {
      const view = el('div', 'cases-index');
      const head = el('header', 'cases-head');
      const h = el('h1', null, 'Case studies');
      h.tabIndex = -1; h.dataset.focus = '';
      head.append(h, el('p', 'label', projects.length + (projects.length === 1 ? ' project' : ' projects')));
      const cols = el('div', 'case-cols');
      cols.setAttribute('aria-hidden', 'true');
      for (const c of ['Code', 'Project', 'Type']) cols.append(el('span', null, c));
      const list = el('ol', 'case-rows');
      for (const p of projects) {
        const li = el('li'), a = link(p.id, 'case-row');
        // the title, then the summary in the muted meta style; the role shows in the case header (os.css, .case-main)
        const main = el('span', 'case-main');
        main.append(el('span', 'case-title', p.title || p.id));
        if (p.summary) main.append(el('span', 'case-meta', p.summary));
        // the fourth cell stays empty: the row grid keeps its columns, the year is no longer shown
        const spare = el('span', 'case-year'); spare.setAttribute('aria-hidden', 'true');
        a.append(el('span', 'case-code', p.code || ''), main, el('span', 'case-type', p.type || ''), spare);
        const go = el('span', 'case-go'); go.innerHTML = ARROW;
        a.append(go); li.append(a); list.append(li);
      }
      view.append(head, cols, list);
      return view;
    }

    function reader(p) {
      const view = el('div', 'cases-read');
      // the column and the turn show the pieces of the same kind: case studies beside case studies
      const projects = readable.filter(q => q.kind === p.kind);

      const side = el('nav', 'cases-side');
      side.setAttribute('aria-label', 'All case studies');
      const all = link('', 'cases-all'); all.innerHTML = ARROW; all.append('All cases');
      const list = el('ol');
      for (const q of projects) {
        const li = el('li'), a = link(q.id, 'side-row');
        if (q === p) a.setAttribute('aria-current', 'page');
        a.append(el('span', 'case-code', q.code || ''), el('span', null, q.title || q.id));
        li.append(a); list.append(li);
      }
      side.append(all, list);

      const page = el('article', 'sheet case');
      const inner = el('div', 'sheet-in');
      const back = link('', 'cases-all case-back'); back.innerHTML = ARROW; back.append('All cases');

      const head = el('header', 'case-head');
      const h = el('h1', null, p.title || p.id);
      h.tabIndex = -1; h.dataset.focus = '';
      head.append(el('p', 'case-code', p.code || ''), h);
      if (p.summary) head.append(el('p', 'lead', p.summary));

      // the same facts as the card on the shelf
      const facts = el('dl', 'facts');
      for (const [k, v] of [['Role', p.role], ['Year', p.year], ['Type', p.type], ['Stack', (p.stack || []).join(', ')]]) {
        if (!v) continue;
        const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); facts.append(d);
      }

      const actions = el('div', 'actions');
      const demo = programOf(p.demo);
      if (demo && os.has(demo)) {
        const b = el('button', 'btn main', 'Open demo'); b.type = 'button';
        b.addEventListener('click', () => os.open(demo, p.id));
        actions.append(b);
      }
      for (const l of p.links || []) {
        const href = l && (l.url || l.href);
        if (!href || !/^(https?:|mailto:)/i.test(href)) continue;
        const a = el('a', 'btn', l.label || l.title || href);
        a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
        actions.append(a);
      }

      // a video: its own file plays here (never by itself), a video elsewhere opens in a new tab
      const v = p.kind === 'video' ? p.video || {} : null;
      if (v && v.url && /^https:/i.test(v.url)) { const a = el('a', 'btn main', 'Watch the video'); a.href = v.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; actions.prepend(a); }
      let media = null;
      if (v && v.file) {
        media = el('figure', 'case-video');
        const vid = el('video'); vid.controls = true; vid.preload = 'none'; vid.src = os.url(v.file);
        if (v.poster) vid.poster = os.url(v.poster);
        media.append(vid);
      }

      const body = el('div', 'prose numbered');
      const mine = shown;
      text(p).then(t => { if (mine === shown) body.append(markdown(t, os.url(textOf(p)))); })
        .catch(() => { if (mine === shown) body.append(el('p', 'quiet', 'The text of this case study could not be loaded.')); });

      const i = projects.indexOf(p), turn = el('nav', 'case-turn');
      turn.setAttribute('aria-label', 'Other case studies');
      for (const [q, word, cls] of [[projects[i - 1], 'Previous', 'prev'], [projects[i + 1], 'Next', 'next']]) {
        if (!q) { turn.append(el('span')); continue; }
        const a = link(q.id, 'turn ' + cls);
        a.append(el('span', 'label', word), el('span', 'turn-title', q.title || q.id));
        turn.append(a);
      }

      inner.append(back, head);
      if (facts.children.length) inner.append(facts);
      if (actions.children.length) inner.append(actions);
      if (media) inner.append(media);
      if (v) inner.append(el('p', 'label case-transcript', 'Transcript'));
      inner.append(body);
      if (projects.length > 1) inner.append(turn);
      page.append(inner);
      view.append(side, page);
      return view;
    }

    function show(id, byHand) {
      const p = readable.find(x => x.id === id);
      shown++;
      root.replaceChildren(p ? reader(p) : index());
      root.dataset.view = p ? 'case' : 'list';
      os.setArg(p ? p.id : '');
      os.setTitle(p ? p.title : '');
      // after a click or a key press the new view takes the focus, so Tab continues from its top
      if (byHand) root.querySelector('[data-focus]')?.focus({ preventScroll: true });
    }

    os.onArg(id => show(id));
    show(os.arg);
  },
};
