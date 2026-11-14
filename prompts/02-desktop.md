# Run 2: the desktop inside the monitor

Quality is the goal. The flight into the screen is the best moment of the site, and this run decides what the visitor lands on. A hiring manager should find a case study within 30 seconds of arriving and never feel they are playing with a toy.

Read `CLAUDE.md` and `room/README.md` first. Run 1 is done: the room, the baked light, the camera and the flight into the screen all work. `os/index.html` is a placeholder (a wallpaper, a clock and the name). Replace it.

## What you build in this run

The desktop shell, three programs, and the small link between the room and the desktop. You do not build the demo programs (the evidence agent is run 3), the plain page, or new light states. You do not change the room's look.

## How the screen works (from run 1, do not break it)

- The monitor shows `os/index.html` in an iframe that sits behind the WebGL canvas. The iframe is always laid out at the size of the browser window, then scaled down onto the monitor with a CSS 3D transform. When the camera arrives, the transform is switched off and the page is simply the window.
- So the same page is seen at three sizes. In the wide shot the screen is about 220 px wide on a 1920 px window. In the desk shot it is about 580 px. Inside, it is the full window. The idle desktop must read at all three.
- The monitor takes the window's proportions, between 1.3 and 2.7 wide to high. Under 700 px width the page is cropped on the monitor and shown in full only inside.
- The monitor switches on about two seconds after load, like a tube. The page must have painted by then. No intro animation of its own, and the first paint must not wait for a fetch.
- The light the screen throws into the room is baked, and it is blue (`screen_color` in `blender/build_room.py`). Keep the wallpaper's overall colour close to that blue, or the glow on the desk will not match the screen.
- While the camera is in the room, the browser redraws the scaled page as the camera drifts. Keep the idle desktop still and cheap: no running animation, no video, no large blurred areas. The room must stay at 60 fps.

## The shell

A calm, original desktop. Not a copy of Windows or macOS, not a retro parody. The cool blue of the screen is the ground, the warm orange of the room is the one accent, everything else is neutral. Use the room's type: Instrument Sans for text, IBM Plex Mono for labels.

- **Idle state.** What the visitor sees across the room: the wallpaper, a large clock and the name from `content/profile.json`, as now, plus the program icons. One element must be large enough to read at 220 px wide.
- **Programs as icons.** One icon per registered program, with its title. Icons are drawn as inline SVG in one family. No emoji.
- **Windows.** A program opens in a window that can be moved, focused, made full size and closed. Windows cannot leave the screen. Sizes follow the window (use `clamp`, `vw`, `vh`), so the desktop works at 1366x768, 1920x1080, 2560x1080 and 390x844.
- **Keyboard.** Tab reaches every control. Escape closes the top window. With no window open, Escape leaves to the room.
- **Stands alone.** `os/index.html` opened directly in a browser tab must work without the room. A hash opens a program: `os/index.html#cases/pipeline`.

## Programs register themselves

Follow contract 5. Each program is a folder `os/apps/<id>/` with an `app.js` that exports `{ id, title, icon, open(windowEl, content) }`. `content` is `{ projects, profile }`, loaded once by the shell from `content/`. The shell lists whatever is registered. Adding a program must be: one folder, plus one line in one list file (for example `os/apps/apps.json`). No shell code changes.

Build these three:

1. **`cases`**: the work. A list of all projects from `content/projects.json` (code, title, type, year), and a reader for the case study. The reader shows the same facts as the shelf card (role, year, type, stack, summary), then the text from the project's `caseStudy` file. Write a small Markdown reader yourself for headings, paragraphs, lists, links, emphasis, code and images. No library from a CDN. If a project has a `demo` and a program with that id is registered, show "Open demo". If not, show nothing.
2. **`about`**: the person. Name, focus, and whatever else `content/profile.json` holds. Empty fields stay off the page. If `cv` is set, link to it.
3. **`colophon`**: how the site was made. Say plainly that it was built with an AI agent, and list what was used (three.js, Blender and Cycles for the baked light, plain HTML for the desktop). No "one prompt" claims. Only facts you can read in this repository.

Create `content/cases/<id>.md` for the four placeholder projects, each with the same four headings: Problem, Approach, Result, Next. The text under them is one plain sentence that says it is a placeholder. I replace these before launch, so judge the layout, not the words.

## The link between room and desktop

The page inside the iframe and the room talk with `postMessage`. Keep it to these three messages:

- Room to desktop: `{ type: 'studio:inside', inside: true | false }` when the camera arrives and when it leaves. The desktop may use it to start and stop anything that moves.
- Desktop to room: `{ type: 'studio:leave' }` when the visitor presses Escape with no window open.
- Room to desktop: `{ type: 'studio:open', app: 'cases', arg: '<project id>' }`.

In `room/main.js`, make only these changes: send and receive the three messages; remove the Escape listener that run 1 attaches to the iframe's window (it would leave the room while a window is open); and make "Open case" on the shelf card close the card, fly into the screen and open that project in `cases`. The "Back to the room" button of the room stays at the bottom right as a way out that always works. Keep that corner of the desktop free.

## Hard rules

- Plain HTML, CSS and JavaScript modules. No framework, no build step, no CDN. The only network request the finished page may make is Google Fonts.
- No project text in program code. Everything shown comes from `content/`.
- Sentence case. Real words. No sound.
- The flight must still end exactly: `window.studio.arrival` under 0.1 px, no jump, no blur, no change in colour as the page takes over.
- Original work only.

## Process

1. Build a complete first version. Run `npm run visit` and `npm run check -- --query "view=screen"`. Fix every error.
2. Add the inside of the desktop to `tools/visit.mjs`: the idle desktop, `cases` open on the list, one case open, `about` open. Then run at least five improvement rounds. In each round read the wide shot, the desk shot, the end of the flight and the four inside shots. Judge them as a harsh art director who compares the desktop with the best product interfaces on the web. Name the three weakest things. Fix them. Check again.
3. Check the frame rate in the room with the new desktop on the monitor. Under 55 fps at 1920x1080 in the wide shot: make the desktop cheaper before you add anything. `npm run visit -- --uncapped` shows the headroom (about 880 fps before this run).
4. Check 1366x768, 2560x1080 and 390x844, and `os/index.html` on its own.
5. Stop when one more round would not show to a viewer, or at 90 minutes from your start.
6. Write `os/README.md`, short, for a less capable model that will continue this work: how to add a program, how to add a case study, the three messages, and what must stay cheap on the idle desktop. Add the three messages to `room/README.md`.
7. Leave the work uncommitted for my review. Final reply, five lines or fewer: what the visitor sees on arrival, how to reach a case study, what you changed in the room, any known flaw.
