# The site

The page inside the monitor: a calm personal website on paper, chosen by the owner on 11 Dec 2026 from two mockups (`mockups/a-statement.html` was the one picked). It replaced the earlier desktop with windows. Plain HTML, CSS and JavaScript modules, no build step. It also works alone: open `os/index.html` in a tab. An address opens a page: `os/index.html#cases/contractor-search`.

The index is a statement (the name, then the focus lines from `profile.json`), a soft warm glow behind it, and the list of work (one row per project, opening on hover to show its summary). Each registered program is a page of the site, listed in the menu at the top; one page is open at a time, over the index.

Read `CLAUDE.md` in the project root first. Contracts 1, 4 and 5 hold here.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The index: glow, bar (name and menu), statement, work list, footer, and the empty page layer. |
| `os.css` | The look of the site, the page layer, and shared classes for programs (listed at the end of the file). |
| `shell.js` | Loads `content/` once, draws the index, loads the programs, opens one page at a time, and handles the glow, the keyboard, the address and the link to the room. |
| `apps/apps.json` | The list of programs, in the order they are shown. |
| `apps/<id>/app.js` | One program. |
| `lib/markdown.js` | The Markdown reader: `markdown(text, base)` returns DOM nodes. The header of the file lists what it understands. `tools/lib/markdown-html.mjs` is its twin for the build (Node, HTML strings): change one, change the other. |
| `lib/pieces.js` | The model of the content: the kinds of piece (case, demo, video, memo, library, training, life), the fields each needs, and where each opens (`siteAddress`, `pagePath`). Read by the shell, the room and the tools. `content/README.md` explains it. |
| `lib/collection.js` | A list grouped by topic and a reader for one item. The library and the teaching hub are both collections, set up with a few words each. |
| `apps/library/` | The library: items of kind `library`. Its `app.css` styles every collection. |
| `apps/teaching/` | The teaching hub: items of kind `training`, free to reuse when they carry a licence. The laptop in the room opens the site here (`#teaching`). |

All words shown come from `content/`: `projects.json`, `profile.json`, `cases/<id>.md` and `colophon.md`. Do not write project text into a program.

## Add a program

1. Make the folder `os/apps/<id>/` with an `app.js`:

```js
export default {
  id: 'notes',                        // same as the folder name
  title: 'Notes',                     // shown in the menu
  icon: '<svg viewBox="0 0 24 24"><path d="M5 5h14v14H5z"/><path class="a" d="M8 9h8"/></svg>',
    open(pageEl, content, os) {         // pageEl: the empty page, as high as the window below the bar. content: { projects, profile }
    const page = document.createElement('article');
    page.className = 'sheet';
    page.innerHTML = '<div class="sheet-in"><p class="label">Notes</p><h1></h1></div>';
    page.querySelector('h1').textContent = content.profile.name;
    pageEl.append(page);
  },
};
```

2. Add the id to `os/apps/apps.json`. That is all: no change to the shell.

Rules for a program:

- `icon` is no longer shown; programs may keep it. No emoji anywhere.
- The page is a fixed box: scroll inside it (`.sheet` does). Put `data-focus` on the heading that should get the keyboard when the page opens.
- `os`, the third argument, is the program's link to the shell:
  - `os.arg`: what to show first (the part after the slash in `#cases/contractor-search`), or `''`.
  - `os.onArg(fn)`: called when the program is already open and is asked to show something else.
  - `os.setArg(arg)`: tell the shell what is shown now. The address becomes `#<id>/<arg>`.
  - `os.setTitle(text)`: the document title, before the name.
  - `os.open(id, arg)`, `os.has(id)`: open another program, or ask if it is registered.
  - `os.url(path)`: the address of a file given relative to the site root, for example `os.url('content/colophon.md')`.
  - `os.onClose(fn)`: called when the page closes (another page opens, Escape, or the menu). Stop timers here.
- Use the shared classes in `os.css` (`.sheet`, `.label`, `.lead`, `.facts`, `.rows`, `.actions`, `.btn`, `.prose`) before writing new styles. If a program needs its own style sheet, add it from `app.js` as `apps/cases/app.js` does.
- Never set `innerHTML` from content. Use `textContent`, or `markdown()` for Markdown.
- A project's `demo` in `projects.json` ends in a program id (`os/apps/evidence-agent`). When a program with that id is registered, the case study shows "Open demo" and calls its `open` with the project id as `os.arg`. Nothing else is needed. An entry of kind `demo` opens its program directly: its address in the site is `#<program>/<id>`, and its own page and a shared link (`/?open=<id>`) lead there.

## The rule for demos

A demo runs in the browser on recorded or synthetic data: a JSON file of recorded answers next to the program, or data the program makes itself. It never calls a model, an API or any host but this site, and the Content-Security-Policy (`connect-src 'self'`) blocks it if it tries. No key ever goes into this repository or the browser: `npm run validate` scans for key-shaped strings and fails.

If a demo one day needs a live model call, it goes through a small server function (for example a Cloudflare Pages Function under `functions/`) that holds the key as a secret of the host, limits the rate per visitor, and has a spending cap with the model provider. The page calls only that function, on this site's own address. That function is not built; building it is a run of its own, with the owner's yes.

Client and employer work stays anonymized and synthetic in demos too.

## Add a case study, memo, video or library item

See `content/README.md`: every kind is one entry in `projects.json` and its files. A memo or a video transcript opens in the same reader as a case study (`#cases/<id>`); a library item in the library (`#library/<id>`). The steps below are for a case study.


1. Add the project to `content/projects.json` (see the note at the top of that file).
2. Write `content/cases/<id>.md` and set the project's `caseStudy` to that path.
3. Start the sections with `##` headings. They are numbered and set beside their text. The title, summary and facts above come from `projects.json`, so do not repeat them in the file. Images go next to the file and are linked relative to it: `![Alt text](img/chart.png "Caption")`.

## The link to the room

The same site runs on two screens in the room: the monitor and the laptop, which opens at `#teaching`. With `?drafts` in the address (the room passes it on), entries marked `draft` are shown; without it they are filtered out when the content loads in `shell.js`.

Three `postMessage` messages, and no others. The shell only accepts messages from its parent page on the same origin.

| Direction | Message | Meaning |
| --- | --- | --- |
| Room to site | `{ type: 'studio:inside', inside: true \| false }` | The camera has arrived, or is leaving. The shell sets `data-inside` on `<html>`. |
| Site to room | `{ type: 'studio:leave' }` | Escape was pressed on the index (no page open). |
| Room to site | `{ type: 'studio:open', app: 'cases', arg: '<project id>' }` | Open a page, as the address would. |

Opened alone in a tab, the site counts as inside from the start. Escape closes the open page; on the index it leaves to the room.

## What must stay cheap

While the camera is in the room, the browser redraws this page, scaled down, on every frame. The room must hold 60 fps (`npm run visit -- --uncapped` shows about 800 in the wide shot).

- Nothing on the index moves while the room looks at it. No running animation, no video, no `backdrop-filter`, no large blur. The glow is one plain gradient: it rests while `data-inside` is `false` and drifts after the pointer only while it is `true`.
- The only other motion is on the visitor's own action (hover on a row, the short fade of a page opening), and the fade only while `data-inside` is `true`. If a program must animate, start on `studio:inside` true and stop on false: check `document.documentElement.dataset.inside`.
- The statement is the element that reads at about 220 px screen width, as the site is seen in the wide shot. Keep it large.
- Keep the bottom right corner free of anything fixed. The room's "Back to the room" button sits there (`--base`).
- Known mismatch: the baked light in the room still assumes a blue screen (`screen_color` in `blender/build_room.py`), while the site is light paper. A re-bake with a warm white screen colour would make the desk light match. It is a bake, so it is work for the room, not for this folder.

## Check

`npm run visit -- --tag <name>` flies in and saves the site on arrival (`-fly-end`), the work list with one row open (`-os-index`), the case list, one case, About, the Colophon and a case opened from the shelf card. `node tools/check.mjs --path "os/index.html#cases/contractor-search" --width 390 --height 844 --name phone` checks the site alone. Read every screenshot.
