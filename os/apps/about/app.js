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
    if (filled(p.focus)) head.append(el('p', 'about-focus quiet', 'Focus: ' + [].concat(p.focus).filter(filled).map((x, i) => (i && !/^.[A-Z]/.test(x) ? x[0].toLowerCase() + x.slice(1) : x)).join(', ')));
    inner.append(head);

    // the next step comes first: the CV when there is one, the profiles, then the cases
    const actions = el('div', 'actions');
    if (filled(p.cv)) {
      const cv = String(p.cv).trim();
      if (web(cv) || (/^[\w-][\w./-]*$/.test(cv) && !cv.includes('..'))) {
        const a = el('a', 'btn main', 'CV (PDF)');
        a.href = web(cv) ? cv : os.url(cv); a.target = '_blank'; a.rel = 'noopener noreferrer';
        actions.append(a);
      }
    }
    for (const l of p.links || []) {
      const href = l && (l.url || l.href);
      if (!web(href)) continue;
      const name = l.label || l.title || href.replace(/^(https?:\/\/|mailto:)/, '');
      const a = el('a', 'btn', name === 'LinkedIn' ? 'Contact on LinkedIn' : name);
      a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
      actions.append(a);
    }
    if (os.has('cases')) {
      const b = el('button', 'btn', 'See the case studies'); b.type = 'button';
      b.addEventListener('click', () => os.open('cases'));
      actions.append(b);
    }
    if (actions.children.length) inner.append(actions);

    // experience and education right after the actions, so role and dates show on the first phone screen
    for (const [key, label] of [['experience', 'Experience'], ['education', 'Education']]) {
      const items = [].concat(p[key] || []).filter(x => x && typeof x === 'object' && (filled(x.role) || filled(x.org)));
      if (!items.length) continue;
      const sec = el('section', 'about-sec');
      sec.append(el('h2', 'label', label));
      const list = el('dl', 'facts');
      for (const x of items) {
        const d = el('div');
        d.append(el('dt', null, [x.dates].filter(filled).join('')));
        d.append(el('dd', null, [x.role, x.org].filter(filled).join(', ')));
        list.append(d);
      }
      sec.append(list); inner.append(sec);
    }

    if (filled(p.about)) {
      const text = el('div', 'prose');
      for (const para of String(p.about).split(/\n\s*\n/)) if (para.trim()) text.append(el('p', null, para.trim()));
      inner.append(text);
    }

    // any other field of the profile, shown as a plain row
    const known = ['name', 'headline', 'about', 'focus', 'cv', 'links', 'experience', 'education'];
    const extra = el('dl', 'facts');
    for (const [k, v] of Object.entries(p)) {
      if (k.startsWith('_') || known.includes(k) || !filled(v) || (typeof v === 'object' && !Array.isArray(v))) continue;
      if (Array.isArray(v) && v.some(x => x && typeof x === 'object')) continue;
      const d = el('div'); d.append(el('dt', null, words(k)), el('dd', null, [].concat(v).join(', '))); extra.append(d);
    }
    if (extra.children.length) inner.append(extra);

    page.append(inner);
    win.append(page);
  },
};
