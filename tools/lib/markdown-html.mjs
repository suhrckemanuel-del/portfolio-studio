// The Markdown reader of the site, for Node: returns an HTML string with all text escaped.
//
//   markdownHtml(text, { base, site }) -> string
//
// It follows the same rules as os/lib/markdown.js, which builds DOM nodes in the browser.
// The two must stay the same: change one, change the other.
// `base` is the address of the Markdown file (for relative links and images), `site` the origin of
// the site: links that leave it open in a new tab with rel="noopener noreferrer".
//
// Blocks:  # headings (1 to 6)   paragraphs   - * + and 1. lists (nested by indenting two spaces or more)
//          > quotes   ``` code blocks   --- rules   an image alone on a line becomes a figure
// Inline:  *emphasis* _emphasis_   **strong** __strong__   `code`   [link](address "title")
//          ![image](address "caption")   <https://address>   \* to write a sign as it is
//          two spaces or a backslash at the end of a line break the line
export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function address(raw, base) {
  const s = raw.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^(https?:|mailto:)/i.test(s)) return null;
  if (s.startsWith('#')) return s;
  try { const u = new URL(s, base); return /^(https?:|mailto:)$/.test(u.protocol) ? u.href : null; } catch { return null; }
}

const INLINE = () => new RegExp([
  /\\(?<esc>[\\`*_{}\[\]()#+\-.!>~|])/.source,
  /(?<tick>`+)(?<code>[\s\S]*?[^`])\k<tick>(?!`)/.source,
  /!\[(?<alt>[^\]]*)\]\((?<src>[^)\s]+)(?:\s+"(?<cap>[^"]*)")?\)/.source,
  /\[(?<text>(?:[^\[\]]|\[[^\]]*\])*)\]\((?<href>[^)\s]+)(?:\s+"(?<tip>[^"]*)")?\)/.source,
  /<(?<auto>(?:https?:\/\/|mailto:)[^>\s]+)>/.source,
  /(?<sm>\*\*|__)(?=\S)(?<strong>[\s\S]*?\S)\k<sm>/.source,
  /(?<em>\*|_)(?=\S)(?<emph>[\s\S]*?\S)\k<em>/.source,
  /(?<br>(?: {2,}|\\)\n)/.source,
].join('|'), 'g');

function makeInline(opt) {
  const href = (u) => opt.rel ? opt.rel(u) : u;
  const outside = u => { try { return new URL(u).origin !== opt.site; } catch { return false; } };
  const image = (g) => {
    const src = address(g.src, opt.base);
    return src ? `<img src="${esc(href(src))}" alt="${esc(g.alt || '')}" loading="lazy" decoding="async">` : null;
  };
  function inline(text) {
    const re = INLINE();
    let out = '', last = 0;
    for (let m; (m = re.exec(text));) {
      const g = m.groups;
      const mark = g.sm || g.em;
      if (mark && mark[0] === '_' && (/\w/.test(text[m.index - 1] || '') || /\w/.test(text[re.lastIndex] || ''))) {
        out += esc(text.slice(last, m.index + 1)); last = m.index + 1; re.lastIndex = last; continue;
      }
      out += esc(text.slice(last, m.index));
      last = re.lastIndex;
      if (g.esc) { out += esc(g.esc); continue; }
      if (g.code != null) out += `<code>${esc(g.code.replace(/^ (.+) $/, '$1'))}</code>`;
      else if (g.src) { const img = image(g); out += img || esc(m[0]); }
      else if (g.href || g.auto) {
        const a = address(g.href || g.auto, opt.base);
        if (!a) { out += esc(g.auto || g.text); continue; }
        const ext = outside(a) ? ' target="_blank" rel="noopener noreferrer"' : '';
        const tip = g.tip ? ` title="${esc(g.tip)}"` : '';
        const body = g.auto ? esc(g.auto.replace(/^mailto:/, '')) : inline(g.text);
        out += `<a href="${esc(href(a))}"${tip}${ext}>${body}</a>`;
      }
      else if (g.strong != null) out += `<strong>${inline(g.strong)}</strong>`;
      else if (g.emph != null) out += `<em>${inline(g.emph)}</em>`;
      else if (g.br) out += '<br>';
    }
    return out + esc(text.slice(last));
  }
  return { inline, image };
}

const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const FENCE = /^\s*(`{3,}|~{3,})\s*([\w-]*)\s*$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const FIGURE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/;

function blocks(lines, fx, shift) {
  let i = 0, out = '';
  const blank = s => !s.trim();
  while (i < lines.length) {
    const line = lines[i];
    if (blank(line)) { i++; continue; }

    const fence = line.match(FENCE);
    if (fence) {
      const body = [];
      for (i++; i < lines.length && !(lines[i].trim().startsWith(fence[1]) && !lines[i].trim().replace(/[`~]/g, '')); i++) body.push(lines[i]);
      i++;
      out += `<pre><code${fence[2] ? ` data-lang="${esc(fence[2])}"` : ''}>${esc(body.join('\n'))}</code></pre>\n`;
      continue;
    }

    const head = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (head) { const n = Math.min(6, head[1].length + shift); out += `<h${n}>${fx.inline(head[2])}</h${n}>\n`; i++; continue; }

    if (RULE.test(line)) { out += '<hr>\n'; i++; continue; }

    if (/^\s{0,3}>/.test(line)) {
      const body = [];
      for (; i < lines.length && /^\s{0,3}>/.test(lines[i]); i++) body.push(lines[i].replace(/^\s{0,3}>\s?/, ''));
      out += `<blockquote>${blocks(body, fx, shift)}</blockquote>\n`;
      continue;
    }

    const first = line.match(ITEM);
    if (first) {
      const indent = first[1].length, ordered = /\d/.test(first[2]);
      const start = ordered && parseInt(first[2], 10) !== 1 ? ` start="${parseInt(first[2], 10)}"` : '';
      let items = '';
      while (i < lines.length) {
        const m = lines[i].match(ITEM);
        if (!m || m[1].length > indent + 1 || m[1].length < indent || /\d/.test(m[2]) !== ordered) break;
        const rest = [];
        let textLine = m[3];
        for (i++; i < lines.length; i++) {
          const s = lines[i];
          if (blank(s)) { if (lines[i + 1] !== undefined && /^\s{2,}\S/.test(lines[i + 1])) { rest.push(''); continue; } break; }
          const deeper = s.match(/^(\s*)/)[1].length;
          if (deeper <= indent + 1) break;
          if (!rest.length && !ITEM.test(s)) { textLine += '\n' + s.trim(); continue; }
          rest.push(s.slice(Math.min(deeper, indent + 2)));
        }
        items += `<li>${fx.inline(textLine)}${rest.length ? blocks(rest, fx, shift) : ''}</li>\n`;
        while (i < lines.length && blank(lines[i]) && lines[i + 1] !== undefined && ITEM.test(lines[i + 1])
          && lines[i + 1].match(ITEM)[1].length === indent) i++;
      }
      out += ordered ? `<ol${start}>\n${items}</ol>\n` : `<ul>\n${items}</ul>\n`;
      continue;
    }

    const fig = line.trim().match(FIGURE);
    if (fig) {
      const img = fx.image({ alt: fig[1], src: fig[2] });
      if (img) { out += `<figure>${img}${fig[3] ? `<figcaption>${esc(fig[3])}</figcaption>` : ''}</figure>\n`; i++; continue; }
    }

    const body = [line.replace(/^\s+/, '')];
    for (i++; i < lines.length && !blank(lines[i]) && !FENCE.test(lines[i]) && !/^\s{0,3}(#{1,6}\s|>)/.test(lines[i])
      && !RULE.test(lines[i]) && !ITEM.test(lines[i]); i++) body.push(lines[i].replace(/^\s+/, ''));
    out += `<p>${fx.inline(body.join('\n').replace(/\s+$/, ''))}</p>\n`;
  }
  return out;
}

// opt.base: address of the file. opt.site: origin of the site. opt.rel(url): turns a same-site
// address into the form the page should print (for example a path from the root). opt.shift: add to
// every heading level (1 makes ## an h3).
export function markdownHtml(text, opt = {}) {
  const fx = makeInline(opt);
  return blocks(String(text || '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n'), fx, opt.shift || 0);
}
