// A small Markdown reader, written for this site. No library.
//
//   markdown(text, base) -> DocumentFragment
//
// `base` is the address of the Markdown file: relative links and images are resolved against it.
// It builds DOM nodes and never sets innerHTML, so text from a file cannot become markup.
//
// Blocks:  # headings (1 to 6)   paragraphs   - * + and 1. lists (nested by indenting two spaces or more)
//          > quotes   ``` code blocks   --- rules   an image alone on a line becomes a figure
// Inline:  *emphasis* _emphasis_   **strong** __strong__   `code`   [link](address "title")
//          ![image](address "caption")   <https://address>   \* to write a sign as it is
//          two spaces or a backslash at the end of a line break the line
const el = (tag, text) => { const n = document.createElement(tag); if (text != null) n.textContent = text; return n; };

// Addresses are resolved first and checked after, so the URL parser's clean-up cannot turn them into
// something else. Links may go to the web and to mail, images only to the web.
function address(raw, base, img) {
  const s = raw.trim();
  if (!img && s.startsWith('#')) return s;
  let u;
  try { u = new URL(s, base || document.baseURI); } catch { return null; }
  const ok = u.protocol === 'http:' || u.protocol === 'https:' || (!img && u.protocol === 'mailto:');
  return ok ? u.href : null;
}
const outside = href => { try { return new URL(href, document.baseURI).origin !== location.origin; } catch { return false; } };

const INLINE = new RegExp([
  /\\(?<esc>[\\`*_{}\[\]()#+\-.!>~|])/.source,
  /(?<tick>`+)(?<code>[\s\S]*?[^`])\k<tick>(?!`)/.source,
  /!\[(?<alt>[^\]]*)\]\((?<src>[^)\s]+)(?:\s+"(?<cap>[^"]*)")?\)/.source,
  /\[(?<text>(?:[^\[\]]|\[[^\]]*\])*)\]\((?<href>[^)\s]+)(?:\s+"(?<tip>[^"]*)")?\)/.source,
  /<(?<auto>(?:https?:\/\/|mailto:)[^>\s]+)>/.source,
  /(?<sm>\*\*|__)(?=\S)(?<strong>[\s\S]*?\S)\k<sm>/.source,
  /(?<em>\*|_)(?=\S)(?<emph>[\s\S]*?\S)\k<em>/.source,
  /(?<br>(?: {2,}|\\)\n)/.source,
].join('|'), 'g');

function image(g, base) {
  const src = address(g.src, base, true);
  if (!src) return null;
  const img = el('img');
  img.src = src; img.alt = g.alt || ''; img.loading = 'lazy'; img.decoding = 'async';
  return img;
}

function inline(text, parent, base) {
  let last = 0, buf = '';
  const flush = () => { if (buf) { parent.append(buf); buf = ''; } };
  INLINE.lastIndex = 0;
  for (let m; (m = INLINE.exec(text));) {
    const g = m.groups;
    // an underscore inside a word is not emphasis (snake_case stays as written)
    const mark = g.sm || g.em;
    if (mark && mark[0] === '_' && (/\w/.test(text[m.index - 1] || '') || /\w/.test(text[INLINE.lastIndex] || ''))) {
      buf += text.slice(last, m.index + 1); last = m.index + 1; INLINE.lastIndex = last; continue;
    }
    buf += text.slice(last, m.index);
    last = INLINE.lastIndex;
    if (g.esc) { buf += g.esc; continue; }
    flush();
    if (g.code != null) parent.append(el('code', g.code.replace(/^ (.+) $/, '$1')));
    else if (g.src) { const img = image(g, base); if (img) parent.append(img); else buf += m[0]; }
    else if (g.href || g.auto) {
      const href = address(g.href || g.auto, base);
      if (!href) { buf += g.auto || g.text; continue; }
      const a = el('a');
      a.href = href;
      if (g.tip) a.title = g.tip;
      if (outside(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      if (g.auto) a.textContent = g.auto.replace(/^mailto:/, ''); else inline(g.text, a, base);
      parent.append(a);
    }
    else if (g.strong != null) { const n = el('strong'); inline(g.strong, n, base); parent.append(n); }
    else if (g.emph != null) { const n = el('em'); inline(g.emph, n, base); parent.append(n); }
    else if (g.br) parent.append(el('br'));
    // the nested calls above moved the shared position: put it back
    INLINE.lastIndex = last;
  }
  buf += text.slice(last);
  flush();
}

const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const FENCE = /^\s*(`{3,}|~{3,})\s*([\w-]*)\s*$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const FIGURE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/;

function blocks(lines, parent, base) {
  let i = 0;
  const blank = s => !s.trim();
  while (i < lines.length) {
    const line = lines[i];
    if (blank(line)) { i++; continue; }

    const fence = line.match(FENCE);
    if (fence) {
      const body = [];
      for (i++; i < lines.length && !(lines[i].trim().startsWith(fence[1]) && !lines[i].trim().replace(/[`~]/g, '')); i++) body.push(lines[i]);
      i++;
      const pre = el('pre'), code = el('code', body.join('\n'));
      if (fence[2]) code.dataset.lang = fence[2];
      pre.append(code); parent.append(pre);
      continue;
    }

    const head = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (head) { const h = el('h' + head[1].length); inline(head[2], h, base); parent.append(h); i++; continue; }

    if (RULE.test(line)) { parent.append(el('hr')); i++; continue; }

    if (/^\s{0,3}>/.test(line)) {
      const body = [];
      for (; i < lines.length && /^\s{0,3}>/.test(lines[i]); i++) body.push(lines[i].replace(/^\s{0,3}>\s?/, ''));
      const q = el('blockquote'); blocks(body, q, base); parent.append(q);
      continue;
    }

    const first = line.match(ITEM);
    if (first) {
      const indent = first[1].length, ordered = /\d/.test(first[2]);
      const list = el(ordered ? 'ol' : 'ul');
      if (ordered && parseInt(first[2], 10) !== 1) list.start = parseInt(first[2], 10);
      while (i < lines.length) {
        const m = lines[i].match(ITEM);
        if (!m || m[1].length > indent + 1 || m[1].length < indent || /\d/.test(m[2]) !== ordered) break;
        const li = el('li'), rest = [];
        let textLine = m[3];
        // lines that belong to this item: indented text and nested lists
        for (i++; i < lines.length; i++) {
          const s = lines[i];
          if (blank(s)) { if (lines[i + 1] !== undefined && /^\s{2,}\S/.test(lines[i + 1])) { rest.push(''); continue; } break; }
          const deeper = s.match(/^(\s*)/)[1].length;
          if (deeper <= indent + 1) break;
          if (!rest.length && !ITEM.test(s)) { textLine += '\n' + s.trim(); continue; }
          rest.push(s.slice(Math.min(deeper, indent + 2)));
        }
        inline(textLine, li, base);
        if (rest.length) blocks(rest, li, base);
        list.append(li);
        while (i < lines.length && blank(lines[i]) && lines[i + 1] !== undefined && ITEM.test(lines[i + 1])
          && lines[i + 1].match(ITEM)[1].length === indent) i++;
      }
      parent.append(list);
      continue;
    }

    const fig = line.trim().match(FIGURE);
    if (fig) {
      const img = image({ alt: fig[1], src: fig[2] }, base);
      if (img) {
        const f = el('figure'); f.append(img);
        if (fig[3]) f.append(el('figcaption', fig[3]));
        parent.append(f); i++; continue;
      }
    }

    // a paragraph runs to the next blank line or the next block
    const body = [line.replace(/^\s+/, '')];
    for (i++; i < lines.length && !blank(lines[i]) && !FENCE.test(lines[i]) && !/^\s{0,3}(#{1,6}\s|>)/.test(lines[i])
      && !RULE.test(lines[i]) && !ITEM.test(lines[i]); i++) body.push(lines[i].replace(/^\s+/, ''));
    const p = el('p');
    inline(body.join('\n').replace(/\s+$/, ''), p, base);
    parent.append(p);
  }
}

export function markdown(text, base) {
  const out = document.createDocumentFragment();
  blocks(String(text || '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n'), out, base);
  return out;
}
