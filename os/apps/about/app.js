// About: the person. Shows what content/profile.json holds. Empty fields stay off the page.
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const filled = v => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && String(v).trim() !== '');
const web = href => typeof href === 'string' && /^(https?:|mailto:)/i.test(href);
// 'yearsOfWork' -> 'Years of work'
const words = key => { const s = key.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(); return s[0].toUpperCase() + s.slice(1); };

export default {
  id: 'about',
  title: 'About',
  icon: '<svg viewBox="0 0 24 24"><circle class="a" cx="12" cy="8.6" r="3.6"/><path d="M4.8 20.2c.9-3.7 3.6-5.7 7.2-5.7s6.3 2 7.2 5.7"/></svg>',

  open(win, content, os) {
    const p = content.profile || {};
    const page = el('article', 'sheet about'), inner = el('div', 'sheet-in');

    const head = el('header', 'about-head');
    head.append(el('p', 'label', 'About'));
    if (filled(p.name)) head.append(el('h1', null, p.name));
    if (filled(p.headline)) head.append(el('p', 'lead', p.headline));
    inner.append(head);

    if (filled(p.about)) {
      const text = el('div', 'prose');
      for (const para of String(p.about).split(/\n\s*\n/)) if (para.trim()) text.append(el('p', null, para.trim()));
      inner.append(text);
    }

    if (filled(p.focus)) {
      const sec = el('section', 'about-sec');
      sec.append(el('h2', 'label', 'Focus'));
      const list = el('ol', 'rows');
      for (const f of [].concat(p.focus)) list.append(el('li', null, f));
      sec.append(list); inner.append(sec);
    }

    // beyond work: the entries of content/projects.json with kind "life" (they stand in the bookcase in the room)
    const life = (content.projects || []).filter(e => e.kind === 'life');
    if (life.length) {
      const sec = el('section', 'about-sec');
      sec.append(el('h2', 'label', 'Beyond work'));
      const list = el('dl', 'facts about-life');
      list.style.gridTemplateColumns = 'minmax(0, 1fr)';      // one per line: the texts are sentences
      for (const e of life) {
        const d = el('div');
        d.append(el('dt', null, e.title), el('dd', null, e.summary || ''));
        list.append(d);
      }
      sec.append(list); inner.append(sec);
    }

    // any other field of the profile, shown as a plain row
    const known = ['name', 'headline', 'about', 'focus', 'cv', 'links'];
    const extra = el('dl', 'facts');
    for (const [k, v] of Object.entries(p)) {
      if (k.startsWith('_') || known.includes(k) || !filled(v) || (typeof v === 'object' && !Array.isArray(v))) continue;
      const d = el('div'); d.append(el('dt', null, words(k)), el('dd', null, [].concat(v).join(', '))); extra.append(d);
    }
    if (extra.children.length) inner.append(extra);

    const actions = el('div', 'actions');
    if (os.has('cases')) {
      const b = el('button', 'btn main', 'See the case studies'); b.type = 'button';
      b.addEventListener('click', () => os.open('cases'));
      actions.append(b);
    }
    if (filled(p.cv)) {
      const a = el('a', 'btn', 'Curriculum vitae');
      a.href = web(p.cv) ? p.cv : os.url(p.cv); a.target = '_blank'; a.rel = 'noopener noreferrer';
      actions.append(a);
    }
    for (const l of p.links || []) {
      const href = l && (l.url || l.href);
      if (!web(href)) continue;
      const a = el('a', 'btn', l.label || l.title || href.replace(/^(https?:\/\/|mailto:)/, ''));
      a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
      actions.append(a);
    }
    if (actions.children.length) inner.append(actions);

    page.append(inner);
    win.append(page);
  },
};
