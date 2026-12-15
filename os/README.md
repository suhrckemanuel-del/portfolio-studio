# The desktop

The page inside the monitor. Plain HTML, CSS and JavaScript modules, no build step. It also works alone: open `os/index.html` in a tab. An address opens a program: `os/index.html#cases/pipeline`.

Read `CLAUDE.md` in the project root first. Contracts 1, 4 and 5 hold here.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The idle desktop: wallpaper, bar, clock, name, row of program icons. The clock script is inline so the first paint has the time. |
| `os.css` | The look of the shell, the windows, and shared classes for programs (listed at the end of the file). |
| `shell.js` | Loads `content/` once, loads the programs, manages windows, the keyboard, the address and the link to the room. |
| `apps/apps.json` | The list of programs, in the order they are shown. |
| `apps/<id>/app.js` | One program. |
| `lib/markdown.js` | The Markdown reader: `markdown(text, base)` returns DOM nodes. The header of the file lists what it understands. |

All words shown come from `content/`: `projects.json`, `profile.json`, `cases/<id>.md` and `colophon.md`. Do not write project text into a program.

## Add a program

1. Make the folder `os/apps/<id>/` with an `app.js`:

```js
export default {
  id: 'notes',                        // same as the folder name
  title: 'Notes',                     // shown under the icon and in the window
  icon: '<svg viewBox="0 0 24 24"><path d="M5 5h14v14H5z"/><path class="a" d="M8 9h8"/></svg>',
  size: 'regular',                    // optional. 'regular' grows with its page, 'wide' has a fixed large size
  open(windowEl, content, os) {       // windowEl: the empty inside of the window. content: { projects, profile }
    const page = document.createElement('article');
    page.className = 'sheet';
    page.innerHTML = '<div class="sheet-in"><p class="label">Notes</p><h1></h1></div>';
    page.querySelector('h1').textContent = content.profile.name;
    windowEl.append(page);
  },
};
```

2. Add the id to `os/apps/apps.json`. That is all: no change to the shell.

Rules for a program:

- The icon is an inline SVG on a 24 unit grid, drawn with lines only (the shell sets stroke and width). Give one part `class="a"` to draw it in the accent colour. No emoji.
- `os`, the third argument, is the program's link to the shell:
  - `os.arg`: what to show first (the part after the slash in `#cases/pipeline`), or `''`.
  - `os.onArg(fn)`: called when the program is already open and is asked to show something else.
  - `os.setArg(arg)`: tell the shell what is shown now. The address becomes `#<id>/<arg>`.
  - `os.setTitle(text)`: second part of the window title.
  - `os.open(id, arg)`, `os.has(id)`: open another program, or ask if it is registered.
  - `os.url(path)`: the address of a file given relative to the site root, for example `os.url('content/colophon.md')`. It returns `null` for anything that would leave the site (another host, `javascript:`, `data:`): links to other sites are written as they are, not passed through `os.url`.
  - `os.onClose(fn)`: called when the window closes. Stop timers here.
- Use the shared classes in `os.css` (`.sheet`, `.label`, `.lead`, `.facts`, `.rows`, `.actions`, `.btn`, `.prose`) before writing new styles. If a program needs its own style sheet, add it from `app.js` as `apps/cases/app.js` does.
- Never set `innerHTML` from content. Use `textContent`, or `markdown()` for Markdown.
- A project's `demo` in `projects.json` ends in a program id (`os/apps/evidence-agent`). When a program with that id is registered, the case study shows "Open demo" and calls its `open` with the project id as `os.arg`. Nothing else is needed.

## Add a case study

1. Add the project to `content/projects.json` (see the note at the top of that file).
2. Write `content/cases/<id>.md` and set the project's `caseStudy` to that path.
3. Start the sections with `##` headings. They are numbered and set beside their text. The title, summary and facts above come from `projects.json`, so do not repeat them in the file. Images go next to the file and are linked relative to it: `![Alt text](img/chart.png "Caption")`.

## The link to the room

Three `postMessage` messages, and no others. The shell only accepts messages from its parent page on the same origin.

| Direction | Message | Meaning |
| --- | --- | --- |
| Room to desktop | `{ type: 'studio:inside', inside: true \| false }` | The camera has arrived, or is leaving. The shell sets `data-inside` on `<html>`. |
| Desktop to room | `{ type: 'studio:leave' }` | Escape was pressed with no window open. |
| Room to desktop | `{ type: 'studio:open', app: 'cases', arg: '<project id>' }` | Open a program, as the address would. |

Opened alone in a tab, the desktop counts as inside from the start.

On a tall, narrow window (a phone) the monitor keeps a landscape screen (`MIN_ASPECT` 1.3 in `room/screen.js`), so seen from the room only a band of the page shows. `fitDesk()` in `shell.js` scales the idle desk down to fit that band while `data-inside` is `false`, and back to full size on arrival. Keep its `MIN_ASPECT` equal to the room's.

## What must stay cheap

While the camera is in the room, the browser redraws this page, scaled down, on every frame. The room must hold 60 fps (`npm run visit -- --uncapped` shows about 800 in the wide shot).

- Nothing on the idle desktop moves. No running animation, no video, no `backdrop-filter`, no large blur.
- The only motion is the short opening of a window, and only while `data-inside` is `true`. If a program must animate, start on `studio:inside` true and stop on false: check `document.documentElement.dataset.inside`.
- The first paint must not wait for a fetch. Name and icons arrive after it and their space is reserved, so nothing jumps.
- Keep the wallpaper's overall colour close to the blue the screen throws into the room (`screen_color` in `blender/build_room.py`).
- The clock must stay readable at about 220 px screen width. That is how the desktop is seen in the wide shot.
- Keep the bottom right corner free. The room's "Back to the room" button sits there, which is why full size windows leave the strip `--base` open.

## Check

`npm run visit -- --tag <name>` flies in and saves the idle desktop (`-fly-end`), the case list, one case, About, the Colophon and a case opened from the shelf card. `node tools/check.mjs --path "os/index.html#cases/pipeline" --width 390 --height 844 --name phone` checks the desktop alone. Read every screenshot.
