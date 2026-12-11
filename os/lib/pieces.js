// The kinds of work the site shows, and where each one opens. One list for every reader:
// the site in the monitor (os/), the room (room/), and the build and the check in tools/ (Node).
// No DOM and no project text here: only the rules of the model. content/README.md explains them.
//
// Every entry of content/projects.json has a `kind`. The fields every kind needs are in COMMON,
// the fields one kind needs are in KINDS[kind].needs. A path is relative to the site root.

export const COMMON = ['id', 'kind', 'title', 'summary', 'year'];

export const KINDS = {
  case:    { label: 'Case study', needs: ['caseStudy'] },          // caseStudy: content/cases/<id>.md
  demo:    { label: 'Demo',       needs: ['demo'] },               // demo: os/apps/<program id>
  video:   { label: 'Video',      needs: ['video'] },              // video: { file | url, transcript, poster?, length? }
  memo:    { label: 'Memo',       needs: ['memo'] },               // memo: content/memos/<id>.md
  library: { label: 'Library',    needs: ['library'] },            // library: { topic, level, format, file? | url?, notes? }
};

export const LEVELS = ['introductory', 'intermediate', 'advanced'];
export const FORMATS = ['course', 'notes', 'model', 'slides', 'reading list', 'exercise'];

// The Markdown text of an entry, if it has one: the case study, the memo, the video's transcript
// or the notes of a library item.
export function textOf(p) {
  if (!p) return '';
  if (p.kind === 'memo') return p.memo || '';
  if (p.kind === 'video') return (p.video && p.video.transcript) || '';
  if (p.kind === 'library') return (p.library && p.library.notes) || '';
  return p.caseStudy || '';
}

// The program id named by a demo field ('os/apps/evidence-agent' -> 'evidence-agent').
export const programOf = demo => (demo ? String(demo).split('/').filter(Boolean).pop() : '');

// Where the entry opens in the site inside the monitor: '<program>/<argument>', or '' when it has
// no view there. `has(id)` says whether a program is registered (the build passes the list of folders).
export function siteAddress(p, has = () => true) {
  if (!p || !p.id) return '';
  if (p.kind === 'demo') { const app = programOf(p.demo); return app && has(app) ? app + '/' + p.id : ''; }
  if (p.kind === 'library') return has('library') ? 'library/' + p.id : '';
  return textOf(p) && has('cases') ? 'cases/' + p.id : '';
}

// Library items are not "work": they stand in the library, not in the list of work.
export const isWork = p => p && p.kind !== 'library';

// The address of the entry's own page, written by tools/build.mjs: /work/<id>/ or /library/<id>/.
export const pagePath = p => (p.kind === 'library' ? '/library/' : '/work/') + p.id + '/';
