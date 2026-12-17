// The kinds of work the site shows, and where each one opens. One list for every reader:
// the site in the monitor (os/), the room (room/), and the build and the check in tools/ (Node).
// No DOM and no project text here: only the rules of the model. content/README.md explains them.
//
// Every entry of content/projects.json has a `kind`. The fields every kind needs are in COMMON,
// the fields one kind needs are in KINDS[kind].needs. A path is relative to the site root.

export const COMMON = ['id', 'kind', 'title', 'summary', 'year'];
// kinds whose entries may leave out the year (a pastime has no single year)
export const NO_YEAR = ['life'];

export const KINDS = {
  case:    { label: 'Case study', needs: ['caseStudy'] },          // caseStudy: content/cases/<id>.md
  demo:    { label: 'Demo',       needs: ['demo'] },               // demo: os/apps/<program id>
  video:   { label: 'Video',      needs: ['video'] },              // video: { file | url, transcript, poster?, length? }
  memo:    { label: 'Memo',       needs: ['memo'] },               // memo: content/memos/<id>.md
  library: { label: 'Library',    needs: ['library'] },            // library: { topic, level, format, file? | url?, notes? }
  training:{ label: 'Training',   needs: ['training'] },           // training: { topic, level, format, audience?, length?, licence?, file? | url? | notes? }
  life:    { label: 'Beyond work', needs: [] },                    // a pastime or interest; shown on About and in the bookcase
};

// Which part of the site an entry belongs to: the list of work, the library, the teaching hub, or About.
export const groupOf = p => (p?.kind === 'library' ? 'library' : p?.kind === 'training' ? 'teaching' : p?.kind === 'life' ? 'life' : 'work');

export const LEVELS = ['introductory', 'intermediate', 'advanced'];
export const FORMATS = ['course', 'notes', 'model', 'slides', 'reading list', 'exercise', 'workshop', 'book', 'certificate'];
// licences a training may be shared under, so others can reuse it
export const LICENCES = ['CC BY 4.0', 'CC BY-SA 4.0', 'CC BY-NC 4.0', 'CC0 1.0'];

// The Markdown text of an entry, if it has one: the case study, the memo, the video's transcript
// or the notes of a library item.
export function textOf(p) {
  if (!p) return '';
  if (p.kind === 'memo') return p.memo || '';
  if (p.kind === 'video') return (p.video && p.video.transcript) || '';
  if (p.kind === 'library') return (p.library && p.library.notes) || '';
  if (p.kind === 'training') return (p.training && p.training.notes) || '';
  if (p.kind === 'life') return '';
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
  if (p.kind === 'training') return has('teaching') ? 'teaching/' + p.id : '';
  if (p.kind === 'life') return has('about') ? 'about' : '';
  return textOf(p) && has('cases') ? 'cases/' + p.id : '';
}

// Library items, trainings and pastimes are not "work": they have their own places.
export const isWork = p => !!p && groupOf(p) === 'work';

// The address of the entry's own page, written by tools/build.mjs: /work/<id>/, /library/<id>/ or
// /teaching/<id>/. A pastime has no page of its own: '' (it shows on About and in the bookcase).
export const pagePath = p => { const g = groupOf(p); return g === 'life' ? '' : '/' + g + '/' + p.id + '/'; };
