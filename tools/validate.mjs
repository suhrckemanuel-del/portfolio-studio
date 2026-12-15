// The check for the content and the repository. `npm run validate`. Fails loudly and names the entry.
//
//   node tools/validate.mjs                      check content/ and scan the repository for keys
//   node tools/validate.mjs --allow-placeholders  let entries with placeholder: true pass (for building only)
//
// What it checks (content/README.md has the model):
//   1. every entry of content/projects.json: the fields its kind needs, unique id and code, a free shelf
//      slot and a shape from the kit in room/shelf.js, every file it names exists, links are https
//   2. content/profile.json: only text or lists, empty fields are reported as "stays off the site"
//   3. nothing the rules forbid anywhere in content/: email addresses, phone numbers, revenue or usage
//      figures, keys
//   4. no key-shaped string in any file of the repository that git would publish
import { readFile, readdir, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve, relative, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMMON, NO_YEAR, KINDS, LEVELS, FORMATS, LICENCES, programOf, textOf } from '../os/lib/pieces.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const allowPlaceholders = process.argv.includes('--allow-placeholders');
const errors = [], notes = [];
// a draft ("draft": true) is shown only with ?drafts and never built: what is still missing is a note, not an error
let draft = false;
const fail = (where, what) => (draft ? notes : errors).push(`${where}: ${draft ? 'draft, still to do: ' : ''}${what}`);
const exists = async p => { try { await stat(resolve(root, p)); return true; } catch { return false; } };
const filled = v => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && String(v).trim() !== '');
const isPath = v => typeof v === 'string' && !/^[a-z]+:/i.test(v) && !v.startsWith('/') && !v.includes('..');

// ------------------------------------------------------------------ 1. the entries
const read = async p => JSON.parse(await readFile(resolve(root, p), 'utf8'));
let projects = [];
try { projects = (await read('content/projects.json')).projects; } catch (e) { fail('content/projects.json', 'cannot be read: ' + e.message); }
if (!Array.isArray(projects)) { fail('content/projects.json', '"projects" must be a list'); projects = []; }

const shelfCode = await readFile(resolve(root, 'room/shelf.js'), 'utf8');
const kitBlock = shelfCode.slice(shelfCode.indexOf('const KIT'));
const SHAPES = [...kitBlock.matchAll(/^  ([a-z]+): c =>/gm)].map(m => m[1]);
const caseCode = await readFile(resolve(root, 'room/bookcase.js'), 'utf8');
const LIFE_SHAPES = [...caseCode.slice(caseCode.indexOf('const LIFE')).matchAll(/^  ([a-z]+): (?:c|\(\)) =>/gm)].map(m => m[1]);
const programs = new Set((await readdir(resolve(root, 'os/apps'), { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name));
const listed = new Set(await read('os/apps/apps.json'));

const ids = new Set(), codes = new Set(), slots = new Set();
for (const [n, p] of projects.entries()) {
  const at = `content/projects.json entry ${n + 1}` + (p && p.id ? ` ("${p.id}")` : '');
  draft = false;
  if (!p || typeof p !== 'object') { fail(at, 'is not an object'); continue; }
  draft = p.draft === true;
  if (draft) notes.push(`${at}: is a draft, shown only with ?drafts and left out of the build. Remove "draft" once the owner has checked it`);
  for (const k of COMMON) if (!filled(p[k]) && !(k === 'year' && NO_YEAR.includes(p.kind))) fail(at, `has no "${k}"`);
  const kind = KINDS[p.kind];
  if (p.kind && !kind) fail(at, `kind "${p.kind}" is not one of ${Object.keys(KINDS).join(', ')}`);
  if (kind) for (const k of kind.needs) if (!filled(p[k])) fail(at, `is a ${p.kind} and needs "${k}"`);
  if (p.id && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id)) fail(at, 'id must be lower case letters, digits and dashes (it is the address /work/<id>/)');
  if (p.id) { if (ids.has(p.id)) fail(at, 'id is used twice'); ids.add(p.id); }
  if (p.code) { if (!/^[A-Z0-9]{2,4}$/.test(p.code)) fail(at, 'code must be 2 to 4 capital letters or digits'); if (codes.has(p.code)) fail(at, 'code is used twice'); codes.add(p.code); }
  if (p.year && !(Number.isInteger(p.year) && p.year > 1990 && p.year < 2100)) fail(at, 'year must be a number such as 2026');
  if (p.summary && p.summary.length > 320) fail(at, `summary is ${p.summary.length} characters; keep it under 320 (it is the link preview text)`);
  if (p.placeholder === true && !allowPlaceholders) fail(at, 'is a placeholder (placeholder: true). Replace it with real work, or run with --allow-placeholders while building');

  // the shelf
  if (p.object && p.kind === 'life') {
    // the bookcase: up to two objects to a row
    const { slot, shape } = p.object;
    if (!/^case-[1-5]$/.test(slot || '')) fail(at, `object.slot "${slot}" must be case-1 (top) to case-5 (bottom)`);
    else if (projects.filter(q => q && q.kind === 'life' && q.object?.slot === slot && (!q.draft || draft)).length > 2) fail(at, `row ${slot} holds more than two objects`);
    if (!LIFE_SHAPES.includes(shape)) fail(at, `object.shape "${shape}" is not in the kit in room/bookcase.js (${LIFE_SHAPES.join(', ')})`);
  } else if (p.object) {
    // the shelf
    const { slot, shape } = p.object;
    if (!/^shelf-[1-6]$/.test(slot || '')) fail(at, `object.slot "${slot}" must be shelf-1 to shelf-6`);
    else if (slots.has(slot)) fail(at, `object.slot ${slot} is taken by another entry`);
    slots.add(slot);
    if (!SHAPES.includes(shape)) fail(at, `object.shape "${shape}" is not in the kit in room/shelf.js (${SHAPES.join(', ')})`);
  }

  // files it names
  const files = [];
  if (p.caseStudy) files.push(['caseStudy', p.caseStudy]);
  if (p.memo) files.push(['memo', p.memo]);
  if (p.kind === 'video' && p.video) {
    const v = p.video;
    if (!filled(v.file) && !filled(v.url)) fail(at, 'video needs "file" (a path in content/) or "url" (https)');
    if (!filled(v.transcript)) fail(at, 'video needs "transcript": a Markdown file, so the video can be read');
    for (const k of ['file', 'transcript', 'poster']) if (filled(v[k])) files.push(['video.' + k, v[k]]);
    if (filled(v.url) && !/^https:\/\//.test(v.url)) fail(at, 'video.url must start with https://');
  }
  if (p.kind === 'library' && p.library) {
    const l = p.library;
    if (!filled(l.topic)) fail(at, 'library needs "topic" (for example "AI" or "Finance")');
    if (!LEVELS.includes(l.level)) fail(at, `library.level must be one of ${LEVELS.join(', ')}`);
    if (!FORMATS.includes(l.format)) fail(at, `library.format must be one of ${FORMATS.join(', ')}`);
    if (!filled(l.file) && !filled(l.url) && !filled(l.notes)) fail(at, 'library needs "notes" (Markdown), "file" or "url"');
    for (const k of ['file', 'notes']) if (filled(l[k])) files.push(['library.' + k, l[k]]);
    if (filled(l.url) && !/^https:\/\//.test(l.url)) fail(at, 'library.url must start with https://');
  }
  if (p.kind === 'training' && p.training) {
    const t = p.training;
    if (!filled(t.topic)) fail(at, 'training needs "topic" (for example "AI" or "Consulting")');
    if (!LEVELS.includes(t.level)) fail(at, `training.level must be one of ${LEVELS.join(', ')}`);
    if (!FORMATS.includes(t.format)) fail(at, `training.format must be one of ${FORMATS.join(', ')}`);
    if (!filled(t.file) && !filled(t.url) && !filled(t.notes)) fail(at, 'training needs "notes" (Markdown), "file" (the slides) or "url"');
    if (filled(t.licence) && !LICENCES.includes(t.licence)) fail(at, `training.licence must be one of ${LICENCES.join(', ')}`);
    for (const k of ['file', 'notes']) if (filled(t[k])) files.push(['training.' + k, t[k]]);
    if (filled(t.url) && !/^https:\/\//.test(t.url)) fail(at, 'training.url must start with https://');
  }
  for (const [k, f] of files) {
    if (!isPath(f) || !f.startsWith('content/')) fail(at, `${k} "${f}" must be a path inside content/, such as content/cases/${p.id}.md`);
    else if (!(await exists(f))) fail(at, `${k} names ${f}, which does not exist`);
  }
  if ((p.kind === 'case' || p.kind === 'memo') && textOf(p) && !/\.md$/.test(textOf(p))) fail(at, 'its text must be a Markdown file (.md)');

  // the demo program
  if (p.demo) {
    const app = programOf(p.demo);
    const there = programs.has(app) && await exists(`os/apps/${app}/app.js`) && listed.has(app);
    if (!there) {
      if (p.kind === 'demo') fail(at, `demo names program "${app}", which is not in os/apps/ with an app.js and listed in os/apps/apps.json`);
      else notes.push(`${at}: its demo "${app}" is not built yet; the page shows no "Open demo" until it is`);
    }
  }

  for (const l of p.links || []) {
    if (!l || !filled(l.label) || !filled(l.url)) fail(at, 'every link needs "label" and "url"');
    else if (!/^https:\/\//.test(l.url)) fail(at, `link "${l.label}" must start with https://`);
  }
}

draft = false;
// ------------------------------------------------------------------ 2. the profile
let profile = {};
try { profile = await read('content/profile.json'); } catch (e) { fail('content/profile.json', 'cannot be read: ' + e.message); }
for (const [k, v] of Object.entries(profile)) {
  if (k.startsWith('_')) continue;
  if (typeof v === 'object' && v !== null && !Array.isArray(v)) fail('content/profile.json', `"${k}" must be text or a list`);
  else if (!filled(v)) notes.push(`content/profile.json: "${k}" is empty and stays off the site`);
  else if (/\b(todo|tbd|lorem|ipsum|xxx)\b/i.test(JSON.stringify(v))) fail('content/profile.json', `"${k}" holds a placeholder`);
}
for (const l of profile.links || []) if (!l || !/^https:\/\//.test(l.url || '')) fail('content/profile.json', 'every link needs an https "url" and a "label"');
if (filled(profile.cv) && !(await exists(profile.cv)) && !/^https:\/\//.test(profile.cv)) fail('content/profile.json', `cv names ${profile.cv}, which does not exist`);

// ------------------------------------------------------------------ 3 and 4. what must never be published
// Key-shaped strings. Each one names the kind of key, so a finding is easy to act on.
const KEYS = [
  ['Anthropic key', /sk-ant-[A-Za-z0-9_-]{20,}/],
  ['OpenAI key', /\bsk-(?:proj-)?[A-Za-z0-9]{32,}/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['GitHub token', /\b(?:ghp|gho|ghs|ghu|ghr)_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{60,}/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['Slack token', /\bxox[abposr]-[A-Za-z0-9-]{10,}/],
  ['Stripe key', /\b[sr]k_live_[A-Za-z0-9]{20,}/],
  ['Cloudflare token', /\bCLOUDFLARE_API_TOKEN\s*[=:]\s*['"]?[A-Za-z0-9_-]{30,}/],
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
  ['key in an assignment', /\b(?:api[_-]?key|secret|access[_-]?token|auth[_-]?token|password)\s*[=:]\s*['"][A-Za-z0-9_\-\/+=]{24,}['"]/i],
];
// What the rules keep off the site (CLAUDE.md): checked in content/ only.
const CONTENT_RULES = [
  ['email address', /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/],
  ['phone number', /\+\d{1,3}(?:[\s./-]?\(?\d{1,5}\)?){2,5}\b|\b0\d{2,4}[\s./-]\d{3,4}[\s./-]?\d{2,5}\b|\(\d{3}\)\s?\d{3}-\d{4}/],
  ['revenue or usage figure', /\b(?:revenue|turnover|ARR|MRR|GMV|sales|users|customers|clients|downloads|visitors|subscribers|signups|sign-ups)\b[^.\n]{0,40}?(?:[€$£]\s?\d|\d[\d,.]*\s?(?:k|m|bn|million|billion|thousand|%|€|\$|£)?\b)|(?:[€$£]\s?\d[\d,.]*\s?(?:k|m|bn|million|billion)?|\d[\d,.]*\s?(?:k|m|bn|million|billion|thousand)?)\s+(?:in\s+)?(?:revenue|turnover|ARR|MRR|GMV|sales|users|customers|clients|downloads|visitors|subscribers|signups|sign-ups)\b/i],
];

// The files git would publish: tracked plus untracked that are not ignored.
let files;
try {
  files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, maxBuffer: 64 << 20 })
    .toString().split('\0').filter(Boolean);
} catch {
  files = [];
  const walk = async d => { for (const e of await readdir(resolve(root, d), { withFileTypes: true })) {
    if (['node_modules', '.git', 'dist', 'shots'].includes(e.name)) continue;
    const p = join(d, e.name); if (e.isDirectory()) await walk(p); else files.push(p.split(sep).join('/')); } };
  await walk('.');
}
const TEXT = /\.(js|mjs|cjs|json|md|html|css|txt|yml|yaml|toml|py|sh|ps1|env|svg|xml)$|^[^.]+$|(^|\/)\.[^/]+$/i;
const SKIP = /^(vendor\/|package-lock\.json$)/;
let scanned = 0;
for (const f of files) {
  if (SKIP.test(f) || !TEXT.test(f)) continue;
  let text;
  try { const s = await stat(resolve(root, f)); if (s.size > 2 << 20) continue; text = await readFile(resolve(root, f), 'utf8'); } catch { continue; }
  scanned++;
  const lines = text.split('\n');
  const look = (rules, label) => lines.forEach((line, i) => {
    if (/validate:\s*allow/.test(line)) return;          // a line may opt out with the words "validate: allow" and a reason
    for (const [what, re] of rules) { const m = line.match(re); if (m) fail(`${f}:${i + 1}`, `${label} ${what}: "${m[0].slice(0, 60)}"`); }
  });
  look(KEYS, 'key-shaped string,');
  if (f.startsWith('content/')) look(CONTENT_RULES, 'forbidden by the rules,');
}
if (!scanned) fail('repository', 'no files were scanned for keys');

// ------------------------------------------------------------------ report
for (const n of notes) console.log('note   ' + n);
if (errors.length) {
  console.error(`\nvalidate: ${errors.length} problem${errors.length === 1 ? '' : 's'}\n`);
  for (const e of errors) console.error('FAIL   ' + e);
  console.error('');
  process.exit(1);
}
console.log(`validate: ok. ${projects.length} entries, ${scanned} files scanned for keys.`);
