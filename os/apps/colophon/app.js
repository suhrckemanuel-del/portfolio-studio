// Colophon: how the site was made. The words are in content/colophon.md, this program only shows them.
import { markdown } from '../../lib/markdown.js';

const FILE = 'content/colophon.md';
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

export default {
  id: 'colophon',
  title: 'Colophon',
  icon: '<svg viewBox="0 0 24 24"><path d="M9 4.2c-2 0-2.9 1-2.9 2.7v2.2c0 1.5-.7 2.4-2.3 2.9 1.6.5 2.3 1.4 2.3 2.9v2.2c0 1.7.9 2.7 2.9 2.7"/><path d="M15 4.2c2 0 2.9 1 2.9 2.7v2.2c0 1.5.7 2.4 2.3 2.9-1.6.5-2.3 1.4-2.3 2.9v2.2c0 1.7-.9 2.7-2.9 2.7"/><circle class="a dot" cx="12" cy="12" r="1.3"/></svg>',

  open(win, content, os) {
    const page = el('article', 'sheet colophon'), inner = el('div', 'sheet-in');
    const head = el('header'), body = el('div', 'prose numbered');
    head.append(el('p', 'label', 'Colophon'));
    inner.append(head, body);
    page.append(inner);
    win.append(page);
    fetch(os.url(FILE)).then(r => { if (!r.ok) throw new Error(FILE + ' ' + r.status); return r.text(); })
      .then(t => body.append(markdown(t, os.url(FILE))))
      .catch(() => body.append(el('p', 'quiet', 'The colophon could not be loaded.')));
  },
};
