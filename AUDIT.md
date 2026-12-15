# Audit after run 2

Written by Fable on 15 November 2026, against commit `2f051aa` (room from run 1, desktop from run 2). Findings only: nothing was changed. `prompts/06-hardening.md` is the run that fixes them.

Severity is judged against the launch: **high** means a visitor can hit it and it costs you the visit, **medium** means fix before launch, **low** means fix when the file is open anyway.

## What was checked and holds

- The six contracts in `CLAUDE.md`. Content is data: no project text in `room/` or `os/` code. Programs register through `os/apps/apps.json` with no shell change. The screen is a real page.
- 60 fps at 1920x1080 in every shot. Uncapped: about 800 fps in the wide shot with the new desktop on the monitor (880 before run 2).
- The flight ends within 0.08 px at 1366x768, 1920x1080 and 2560x1080. No jump or colour change at the hand-over.
- No console errors. The only outside hosts are `fonts.googleapis.com` and `fonts.gstatic.com`.
- Keyboard inside the desktop: Tab reaches every control, Escape closes the top window, then leaves to the room.
- Windows cannot be dragged off the screen. Full size and back keeps the position.
- Addresses: `os/index.html#cases/<id>`, `#about`, `#colophon` open the right view. An unknown address is ignored.
- "Open case" on a shelf card arrives with the case open, also at 390x844 (`npm run visit -- --width 390 --height 844 --slot 2`).
- The Markdown reader builds DOM nodes only. Markup in a Markdown file is shown as text. `javascript:` and `data:` links are not turned into links.
- Both `postMessage` listeners check the sender's window and origin.

## Findings

### High

| Id | Where | What | Fix |
| --- | --- | --- | --- |
| H1 | `room/main.js:54` | If WebGL is off, or `room.glb` or a light map fails to load, the top-level `await` rejects and the page stays black for ever, with no message. Locked-down office laptops and remote desktops are where this happens, and that is the audience. | Catch the failure, show one calm line and a link to the plain page. Do the same when `canvas.getContext('webgl2')` is null. |
| H2 | `index.html:26`, `plain/` | "View as page" links to `plain/`, which does not exist yet (404). It is also the only route for anyone who cannot use the room. | Run 4 builds it. Until then the link is dead. |
| H3 | `room/main.js:200-228` | The room cannot be used with a keyboard. The screen and the shelf objects react to canvas clicks only. Tab reaches "View as page" and nothing else. | Add real buttons to `#ui` (visually quiet, visible on focus): "Open the desktop" and one per shelf object. They call `flyIn()` and `openCard(item)`. |

### Medium

| Id | Where | What | Fix |
| --- | --- | --- | --- |
| M1 | `index.html:4-7` | No meta description, no Open Graph or Twitter card, empty favicon. A link sent to a hiring manager shows no preview in mail, Slack or LinkedIn. | Description from `profile.json` facts, one 1200x630 picture of the wide shot, a small SVG favicon. |
| M2 | `room/light/dusk/`, `vendor/three/` | First visit loads about 11 MB: 8.3 MB of light maps (`props-lamp.exr` alone is 2.9 MB) and 2.1 MB of unminified three.js. The room shows after sky and sun (about 4.2 MB plus the script). Slow on hotel or mobile connections. | Serve with compression (text only: EXR is already compressed). Try `props-lamp` at 1024 instead of 2048 and compare screenshots. Ship the minified three.js build. Measure before and after. |
| M3 | `room/shots.js`, `room/main.js` | `prefers-reduced-motion` is ignored in the room: idle drift, mouse parallax and the 2.7 s flight always run. | With reduced motion: no drift, no parallax, and cut to the screen with a short fade instead of flying. |
| M4 | `tools/visit.mjs:127` | The visit prints frame rate, arrival and modes, but its exit code only reflects console errors. A broken arrival or a slow frame rate passes. There is no pass or fail gate a model can trust. | `npm run verify` with hard assertions. Listed in `prompts/06-hardening.md`. |
| M5 | whole site | No Content-Security-Policy. The "only Google Fonts" rule is kept by discipline, not enforced. | A `<meta http-equiv="Content-Security-Policy">` on `index.html` and `os/index.html`. Needs the inline clock script moved to a file and a hash for the import map. Details in run 6. |
| M6 | deployment | Nothing says which files are published. `.env` is in `.gitignore`, so secrets may sit in the folder. `blender/`, `tools/`, `prompts/`, `shots/`, `node_modules/` and `AUDIT.md` must not go online. | Decide the host, then publish from an allow-list: `index.html`, `room/`, `os/`, `plain/`, `content/`, `vendor/three/` (only the files that are imported). |
| M7 | `content/projects.json` | All four projects are `placeholder: true` and the case studies say so on screen. Nothing stops a launch with placeholders. **Update 8 December 2026:** five real projects replace the placeholders, every fact checked against the evidence ledger in the second-brain vault. `profile.json` still has no headline, about text, CV or links, and all six shelf slots are used (11 December 2026). The gate is still wanted. | The verify gate fails when any shown project has `placeholder: true`, unless run with `--allow-placeholders`. |

### Low

| Id | Where | What | Fix |
| --- | --- | --- | --- |
| L1 | `os/lib/markdown.js:16` | The scheme check reads the raw text. A link address that starts with a control character passes the check and is then cleaned by the URL parser into a `javascript:` address. Only the owner writes these files, so the risk is small. | Resolve first with `new URL`, then allow only `http:`, `https:` and `mailto:` (images: no `mailto:`). |
| L2 | `os/shell.js:84` | `os.url()` resolves any address. A `caseStudy` or `cv` value could point to another site (a request that breaks the network rule) or be a `javascript:` address. | Return the address only when it is `http(s)` on the site's own origin. |
| L3 | `os/shell.js:198` | `decodeURIComponent` throws on a malformed address such as `#%E0%A4%A`. At start this stops the queued `studio:open` from running. | Wrap in `try`, ignore the bad address. |
| L4 | `tools/serve.mjs:23` | The folder check is `file.startsWith(root)` with no separator, so a sibling folder whose name starts with the project's name is reachable. Dot files (`.env`, `.git/`) are served. Local only, bound to 127.0.0.1. | Compare against `root + sep`. Refuse any path segment that starts with a dot. |
| L5 | `room/main.js:227` | Escape pressed while the keyboard focus is in the room page (after tabbing out of the desktop) leaves the room even with a window open. | In mode `screen`, give the focus back to the iframe instead of leaving, or ask the desktop. |
| L6 | `index.html:10`, `os/index.html:10` | The two pages ask Google Fonts for different font lists (the desktop adds italic), so the style sheet is fetched twice. | Use the same address on both pages. |
| L7 | `os/index.html` clock | The clocks show the visitor's local time and ignore `?t=`. Two screenshot runs never match pixel for pixel. | Pass `?t=` through to the desktop, or accept a `?clock=HH:MM` on `os/index.html` for checks. |
| L8 | `os/os.css` (`.win-btn kbd`) | "Esc" is shown beside "Close" on touch devices, where there is no Escape key. | Hide it under `@media (hover: none)`. |
| L9 | `room/main.js:162`, `os/apps/cases/app.js` | The fact rows (Role, Year, Type, Stack) are built twice, once for the shelf card and once for the reader. They can drift apart. | Leave it until a third place needs them. Then one small shared module. |
| L10 | `os/lib/markdown.js` | Known limits of the reader: a link address that contains `)` is cut at the first one, emphasis inside emphasis can mis-nest, no tables. | Add tables only when a case study needs one. |
| L11 | `CLAUDE.md` Layout | The layout list did not name `content/colophon.md`, `os/lib/` or `tools/visit.mjs`. | Done in the hand-over commit. |

## Update after run 8 (11 December 2026)

Closed or eased by run 8 (`prompts/08-site-base.md`):

- **H2** eased: online, `/plain/` redirects to `/work/`, the list of all work, until run 4. Locally `plain/` is still missing.
- **M1** done for the built site: every page, the room and the site in the monitor carry a description, Open Graph and Twitter tags and a 1200 x 630 preview image. The favicon is still empty.
- **M5** done online: a strict Content-Security-Policy in `dist/_headers`, with a hash for the import map. `npm run smoke` checks the room, the site and every page under it.
- **M6** done: `tools/build.mjs` publishes from an allow-list.
- **M7** done: `npm run validate` fails on `placeholder: true`.
- **L3** done: a malformed address is ignored. **L4** done: `tools/serve.mjs` checks the folder with a separator and refuses dot files.

New, from the review of runs 7 and the site redesign (not fixed):

| Id | Severity | Where | What | Fix |
| --- | --- | --- | --- | --- |
| N1 | medium | `room/labels.js`, `room/main.js` | In the wide shot Tab reaches only "View as page": the name tags are hidden there. Enter on a tag opens the card but leaves the focus on `body`; after Escape it is lost. Part of H3. | Make the tags (or the count tag) focusable in the wide shot, move the focus into the card and back to its tag. |
| N2 | medium | site on arrival (`os/index.html`) | On arrival the screen shows the name and focus lines only; nothing says the work list is below. | Make the sub line a link to `#work`, or let the first row show above the fold. Inside the settled look. |
| N3 | low | `os/shell.js`, `os/apps/cases/app.js` | The count is written three ways ("06 projects", "6 projects", "Six projects"); codes alternate orange and blue on the index but are all orange in the case list. | One form, slot colours in the case list too. |
| N4 | low | `room/main.js` hint | On phones the hint names the shelf, which the narrow shot does not show. | Other words when the window is narrow. |
| N5 | low | `CLAUDE.md` | Contract 6 does not list `?open=<id>` yet, and the layout list does not name `dist/`, `README.md`, `content/README.md` or `.github/`. Left for the owner: run 8 did not edit `CLAUDE.md`. | Add one line to contract 6 and to the layout. |
| N6 | low | GitHub Actions | The workflow has not run on GitHub yet: `npm run smoke -- --chromium` passes locally on SwiftShader, but the Linux runner is untested until the first push. | Watch the first run. |

## Update after the bookcase and laptop run (12 December 2026)

Added: a tall bookcase on the right wall (books from `library` entries, objects from `life` entries, plain books as decoration), the open laptop as a second real screen with the teaching hub (`os/apps/teaching`, kind `training`), and `draft: true` for entries the owner has not checked yet (shown only with `?drafts`, never built). Fifteen drafts from the owner's vault wait for his check. Re-baked `dusk` (the only state). Checked at 1920x1080, 1366x768, 2560x1080 and 390x844: 60 fps, arrival in both screens under 0.001 px (the screens' CSS scene now runs in millimetres), no errors, no host but Google Fonts; 847 fps uncapped at 1920. The hint is shorter and says less on phones (eases N4).

| Id | Severity | Where | What | Fix |
| --- | --- | --- | --- | --- |
| B1 | medium | `content/projects.json` | Reviewed with the owner on 12 December 2026. Live: the two Anthropic certificates (as downloads), basketball, the brainwave car. Confirmed but still drafts, because no file is attached yet: the five trainings (licence CC BY 4.0, chosen by the owner), the LBO drills (need a clean copy without firm names or the third-party solutions file) and the Excel course. Dropped by the owner: AmplifyME, podcasts, languages, strength training. Until the trainings have files, the Teaching page says nothing is published yet. | Export each training's slides to PDF, check for client names and third-party images (AI Academy lesson 3 needs source credits), add as `training.file`, remove `draft`. |
| B2 | low | `room/main.js` | `uFly` is shared: while the camera flies into the laptop, the monitor also flattens its curve and dims its glow. Barely visible. | A fly uniform per screen. |
| B3 | low | `room/bookcase.js` | Until the owner confirms the drafts, the live bookcase holds only plain books: nothing in it can be selected, and the laptop's hub says nothing is published yet. | Clears with B1. |
| B4 | low | `CLAUDE.md` | Contract 2 names only `shelf-1` to `shelf-6`; contract 6 lacks `?view=case`, `?view=laptop`, `?drafts`; "Who does what" still gives the room to Fable (the owner decided on 11 December 2026 that Opus does it). Left for the owner. | Three lines in `CLAUDE.md`. |

## Not checked

- Safari and Firefox. Everything was run in Chrome. The desktop uses container queries and named capture groups, which need Safari 16.4 or later.
- A real phone. 390x844 was emulated in Chrome with a mouse.
- A screen reader.
- Frame rate on a laptop without a dedicated graphics card.
- Uncapped frame rate with a window open on the monitor (only the idle desktop was measured).

## Closed in run 4 (15 December 2026, uncommitted until review)

- **H1** `#fallback` in `index.html`: one line and a link to `plain/` when WebGL 2 or a room, light or content file fails. Try `/?light=nope`.
- **H2** `plain/index.html` exists, built from `content/` by `npm run build:plain`.
- **H3** `#keys`: real buttons for "Open the desktop" and each shelf object, visible on keyboard focus.
- **M1** Meta description, Open Graph and Twitter tags, `room/og.png` (1200x630), `room/favicon.svg`. `og:image` is still relative: make it absolute once the host is known.
- **M3** Reduced motion: no drift or parallax, camera moves are cuts behind a short fade.
- **M7** Partly: no project has `placeholder: true` and the placeholder case files are gone. The gate in `npm run verify` is still not built.
- **L1** The Markdown reader resolves with `new URL` first, then allows only `http:`, `https:` and (not for images) `mailto:`.
- **L2** `os.url()` returns `null` for anything off the site's own origin.
- **L3** A malformed address hash is ignored.
- **L5** Escape in the room page while inside the screen gives the focus back to the desktop when a window is open.
- **L6** `index.html` and `os/index.html` ask Google Fonts for the same address.
- **L8** "Esc" is hidden beside "Close" on touch screens.

Still open: M2 (download size), M4 (verify gate), M5 (CSP), M6 (publish allow-list; note `content/cv/` holds a CV with email and phone and must never be published), L4, L7, L9, L10.

Content check in run 4: every claim in `content/` and `plain/index.html` was checked against the evidence ledger and the CV spec. Two lines were changed: the outreach case no longer says the client search was manual (not in the ledger), and the contractor case says the tool contacts no one instead of "sends the requests". All links resolve (three public GitHub repos, the GitHub Pages demo, the GitHub profile; LinkedIn answers bots with 999, as it always does).
