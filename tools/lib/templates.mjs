// The HTML of the built pages: one page per piece, the list of all work, the 404 page, llms.txt and
// the link preview cards. Used by tools/build.mjs. Interface words only: every fact comes from content/.
// The pages need no JavaScript. They use the look of the site in the monitor: /os/os.css (tokens and
// shared classes) and /work/work.css (what only these pages need, source in tools/lib/work.css).
import { KINDS, isWork, pagePath, textOf } from '../../os/lib/pieces.js';
import { esc } from './markdown-html.mjs';

const FONTS = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Instrument+Sans:ital,wght@0,400;0,500;0,600;1,400&display=swap';
const filled = v => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && String(v).trim() !== '');
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const count = (n, one, many) => `${n < NUMBERS.length ? NUMBERS[n] : n} ${n === 1 ? one : many}`;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const kindOf = p => KINDS[p.kind]?.label || '';
// odd shelf slots are orange, even ones blue, as on the shelf and in the list of work
const tone = (p, i) => ((Number(String(p.object?.slot || '').split('-')[1]) || i + 1) % 2 ? 'warm' : 'cool');

// Title, description, canonical address and the tags for link previews (Open Graph, Twitter).
export function meta({ SITE, title, description, image, path, type = 'website' }) {
  const d = esc(description || ''), t = esc(title);
  return [
    `<meta name="description" content="${d}">`,
    `<link rel="canonical" href="${esc(SITE + path)}">`,
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:title" content="${t}">`,
    `<meta property="og:description" content="${d}">`,
    `<meta property="og:url" content="${esc(SITE + path)}">`,
    `<meta property="og:image" content="${esc(SITE + image)}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${t}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${t}">`,
    `<meta name="twitter:description" content="${d}">`,
    `<meta name="twitter:image" content="${esc(SITE + image)}">`,
  ].join('\n');
}

function page(ctx, { title, description, image, path, type, body, cls = '' }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${meta({ SITE: ctx.SITE, title, description, image, path, type })}
<link rel="icon" href="data:,">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FONTS}" rel="stylesheet">
<link rel="stylesheet" href="/os/os.css">
<link rel="stylesheet" href="/work/work.css">
</head>
<body class="w ${cls}">
<!-- Written by tools/build.mjs from content/. Do not edit: change content/ and run npm run build. -->
<header class="w-bar">
  <a class="w-name" href="/work/">${esc(ctx.name)}</a>
  <nav class="w-nav" aria-label="Site"><a class="pill" href="/work/">All work</a><a class="pill" href="/">The studio</a></nav>
</header>
${body}
<footer class="w-foot">
  <span>${esc(ctx.name)}</span>
  <span>Built with an AI agent. <a href="/os/#colophon">How it was made</a></span>
</footer>
</body>
</html>
`;
}

const facts = rows => {
  const r = rows.filter(([, v]) => filled(v));
  return r.length ? `<dl class="facts">${r.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '';
};
const ext = (href, label, cls = 'btn') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
const fileLink = f => '/' + f.split('/').map(encodeURIComponent).join('/');

// One row of a list of pieces: the same row as the list of work in the monitor.
const row = (p, i) => `<li><a class="row ${tone(p, i)}" href="${esc(pagePath(p))}">`
  + `<span class="code">${esc(p.code || '')}</span><span class="title">${esc(p.title)}</span>`
  + `<span class="type">${esc(p.kind === 'case' ? (p.type || kindOf(p)) : kindOf(p))}</span><span class="year">${esc(p.year || '')}</span></a></li>`;

// The page of one piece.
export function piece(ctx, p, { body, studio, others, demoBuilt }) {
  const kind = kindOf(p);
  const i = 0;                       // tone() uses the shelf slot; with no slot a piece is warm
  const L = p.library || p.training || {}, V = p.video || {};
  const rows = p.kind === 'library' || p.kind === 'training'
    ? [['Topic', L.topic], ['Level', L.level && cap(L.level)], ['Format', L.format && cap(L.format)],
       ...(p.kind === 'training' ? [['Audience', L.audience], ['Length', L.length], ['Licence', L.licence]] : []), ['Year', p.year]]
    : [['Role', p.role], ['Year', p.year], ['Type', p.type || kind], ['Stack', (p.stack || []).join(', ')], ...(p.kind === 'video' ? [['Length', V.length]] : [])];

  const actions = [];
  if (studio) actions.push(`<a class="btn main" href="${esc(studio)}">Open in the studio</a>`);
  if (p.kind === 'video' && filled(V.url)) actions.push(ext(V.url, 'Watch the video'));
  if ((p.kind === 'library' || p.kind === 'training') && filled(L.file)) actions.push(`<a class="btn" href="${esc(fileLink(L.file))}" download>Download the ${esc(L.format || 'file')}</a>`);
  if ((p.kind === 'library' || p.kind === 'training') && filled(L.url)) actions.push(ext(L.url, 'Open the ' + (L.format || 'source')));
  for (const l of p.links || []) if (l && /^https:\/\//.test(l.url || '')) actions.push(ext(l.url, l.label || l.url));

  const media = p.kind === 'video' && filled(V.file)
    ? `<figure class="w-video"><video controls preload="none" src="${esc(fileLink(V.file))}"${filled(V.poster) ? ` poster="${esc(fileLink(V.poster))}"` : ''}></video>${filled(V.transcript) ? '<figcaption>The transcript follows below.</figcaption>' : ''}</figure>`
    : '';
  const textHead = p.kind === 'video' && body ? '<h2 class="label w-text-head">Transcript</h2>' : '';
  const reuse = p.kind === 'training' && filled(L.licence) ? `<p class="quiet w-note">Free to reuse and adapt under ${esc(L.licence)}, with credit.</p>` : '';
  const demoNote = p.kind === 'demo' || demoBuilt ? '<p class="quiet w-note">The demo runs inside the studio, on the screen of the computer.</p>' : '';

  // More work: the other pieces, so every shared link leads into the rest
  const moreWork = others.filter(isWork), moreLib = others.filter(q => q.kind === 'library'), moreTeach = others.filter(q => q.kind === 'training');
  const more = (moreWork.length || moreLib.length || moreTeach.length) ? `
<nav class="w-more" aria-labelledby="more-h">
  <div class="head"><h2 id="more-h">More work</h2><a href="/work/">All work</a></div>
  ${moreWork.length ? `<ol class="w-rows">${moreWork.map(row).join('')}</ol>` : ''}
  ${moreTeach.length ? `<h3 class="label w-sub">Teaching</h3><ol class="w-rows">${moreTeach.map(row).join('')}</ol>` : ''}
  ${moreLib.length ? `<h3 class="label w-sub">From the library</h3><ol class="w-rows">${moreLib.map(row).join('')}</ol>` : ''}
</nav>` : '';

  const html = `<main class="w-page">
<article class="w-piece">
  <p class="w-kicker">${p.code ? `<span class="code ${tone(p, i)}">${esc(p.code)}</span>` : ''}<span>${esc([kind, p.year].filter(Boolean).join(' · '))}</span></p>
  <h1>${esc(p.title)}</h1>
  ${p.summary ? `<p class="lead">${esc(p.summary)}</p>` : ''}
  ${facts(rows)}
  ${actions.length ? `<div class="actions">${actions.join('')}</div>` : ''}
  ${reuse}
  ${demoNote}
  ${media}
  ${body ? `${textHead}<div class="prose numbered">\n${body}</div>` : ''}
</article>
${more}
</main>`;
  const description = p.summary || [kind, p.title].join(': ');
  return page(ctx, { title: `${p.title} · ${ctx.name}`, description, image: `/og/${p.id}.png`, path: pagePath(p), type: 'article', body: html });
}

// The list of all work, and of the library. Also where the plain page (run 4) points for now.
export function list(ctx, work, library, teaching = [], life = []) {
  const cases = work.filter(p => textOf(p)).length;
  const sub = work.length ? cap(count(work.length, 'piece of work', 'pieces of work')) + (cases ? `, ${cases === work.length ? 'each' : count(cases, 'one', 'some')} with a text you can read.` : '.') : '';
  const section = (id, title, items) => items.length ? `
<section class="w-more" aria-labelledby="${id}-h">
  <div class="head"><h2 id="${id}-h">${title}</h2><span>${esc(String(items.length).padStart(2, '0'))}</span></div>
  <ol class="w-rows">${items.map(row).join('')}</ol>
</section>` : '';
  const beyond = life.length ? `
<section class="w-more" aria-labelledby="life-h">
  <div class="head"><h2 id="life-h">Beyond work</h2></div>
  ${facts(life.map(p => [p.title, p.summary]))}
</section>` : '';
  const lib = library.length ? `
<section class="w-more" aria-labelledby="lib-h">
  <div class="head"><h2 id="lib-h">Library</h2><span>${esc(String(library.length).padStart(2, '0'))}</span></div>
  <ol class="w-rows">${library.map(row).join('')}</ol>
</section>` : '';
  const html = `<main class="w-page">
<section class="w-hero">
  <p class="kicker">Portfolio</p>
  <h1 class="w-statement">${[ctx.name, ...ctx.focus].filter(Boolean).map((t, i) => `<span class="ln">${i ? '<em>— </em>' : ''}${esc(t)}</span>`).join('')}</h1>
  ${sub ? `<p class="sub">${esc(sub)}</p>` : ''}
  <div class="actions"><a class="btn main" href="/">Open the studio</a></div>
</section>
<section class="w-more" aria-labelledby="work-h">
  <div class="head"><h2 id="work-h">Selected work</h2><span>${esc(String(work.length).padStart(2, '0'))}</span></div>
  <ol class="w-rows">${work.map(row).join('')}</ol>
</section>
${section('teach', 'Teaching', teaching)}
${lib}
${beyond}
</main>`;
  const description = [ctx.focus.join(', '), sub].filter(Boolean).join('. ');
  return page(ctx, { title: `${ctx.name} · Work`, description, image: '/og/home.png', path: '/work/', body: html, cls: 'w-list' });
}

export function notFound(ctx) {
  const html = `<main class="w-page">
<section class="w-hero w-404">
  <p class="kicker">404</p>
  <h1 class="w-statement"><span class="ln">This page does not exist.</span></h1>
  <p class="sub">The address may be old, or have a typing error in it.</p>
  <div class="actions"><a class="btn main" href="/work/">All work</a><a class="btn" href="/">The studio</a></div>
</section>
</main>`;
  return page(ctx, { title: `Not found · ${ctx.name}`, description: 'This page does not exist.', image: '/og/home.png', path: '/404', body: html, cls: 'w-list' });
}

// A plain index for language models (llmstxt.org): what is here, one line per piece, with the address
// of its page and of its Markdown text.
export function llms(ctx, work, library, teaching = [], life = []) {
  const line = p => {
    const md = textOf(p) ? ` Markdown: ${ctx.SITE}/${textOf(p)}` : '';
    return `- [${p.title}](${ctx.SITE}${pagePath(p)}): ${kindOf(p)}, ${p.year}. ${p.summary || ''}${md}`;
  };
  return [
    `# ${ctx.name}`,
    '',
    `> ${[ctx.focus.join(', '), 'A portfolio: a 3D studio with a website on its screen, and a plain page for each piece of work. Built with an AI agent.'].filter(Boolean).join('. ')}`,
    '',
    `Every piece has its own page that reads without JavaScript. The list of all work: ${ctx.SITE}/work/`,
    '',
    '## Work',
    '',
    ...work.map(line),
    ...(teaching.length ? ['', '## Teaching', '', ...teaching.map(line)] : []),
    ...(library.length ? ['', '## Library', '', ...library.map(line)] : []),
    ...(life.length ? ['', '## Beyond work', '', ...life.map(p => `- ${p.title}: ${p.summary || ''}`)] : []),
    '',
    '## Optional',
    '',
    `- [How the site was made](${ctx.SITE}/content/colophon.md)`,
    `- [The studio](${ctx.SITE}/): the 3D room; it needs WebGL and JavaScript`,
    '',
  ].join('\n');
}

// The link preview image, 1200 x 630, in the look of the site: paper, the warm glow, Instrument Sans.
export function card({ name, kicker, code, title, lines = [], home, slot }) {
  const coolCode = (Number(String(slot || '').split('-')[1]) || 1) % 2 === 0;
  const size = title.length > 34 ? 76 : title.length > 22 ? 88 : 100;
  // the statement: the longest line must fit in 1040 px (Instrument Sans is about 0.5 em per letter)
  const homeSize = Math.min(80, Math.floor(1040 / (Math.max(title.length, ...lines.map(l => l.length + 2)) * 0.5)));
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="${FONTS}" rel="stylesheet">
<style>
*{box-sizing:border-box}html,body{margin:0;width:1200px;height:630px;overflow:hidden}
body{background:#f3eee6;color:#17140f;font-family:'Instrument Sans',sans-serif;-webkit-font-smoothing:antialiased;position:relative}
.glow{position:absolute;left:560px;top:-180px;width:820px;height:820px;border-radius:50%;
 background:radial-gradient(closest-side,rgba(217,86,26,.18) 0%,rgba(217,86,26,.07) 45%,rgba(217,86,26,0) 100%)}
.in{position:absolute;inset:0;padding:64px 80px;display:flex;flex-direction:column}
.top{display:flex;justify-content:space-between;font:500 20px/1 'IBM Plex Mono',monospace;letter-spacing:.14em;text-transform:uppercase;color:#6e665b}
.mid{margin-top:auto;margin-bottom:auto}
.code{font:500 26px/1 'IBM Plex Mono',monospace;letter-spacing:.14em;color:${coolCode ? '#2c4fc4' : '#d9561a'};margin:0 0 26px}
h1{margin:0;font-weight:500;font-size:${home ? homeSize : size}px;white-space:${home ? 'nowrap' : 'normal'};line-height:1.02;letter-spacing:-.03em;max-width:1000px}
.ln{display:block}.ln em{font-style:normal;color:#d9561a}
.foot{display:flex;justify-content:space-between;align-items:baseline;border-top:2px solid rgba(23,20,15,.14);padding-top:22px;font:400 22px/1 'IBM Plex Mono',monospace;color:#6e665b}
.foot b{font:500 26px/1 'Instrument Sans',sans-serif;color:#17140f}
</style></head><body><div class="glow"></div><div class="in">
<div class="top"><span>${home ? '' : esc(kicker || '')}</span></div>
<div class="mid">${code ? `<p class="code">${esc(code)}</p>` : ''}<h1>${home
    ? [title, ...lines].map((t, i) => `<span class="ln">${i ? '<em>— </em>' : ''}${esc(t)}</span>`).join('')
    : esc(title)}</h1></div>
<div class="foot"><b>${home ? 'A studio you can walk into' : esc(name)}</b><span>${home ? 'Open the studio' : 'Open in the studio'}</span></div>
</div></body></html>`;
}
