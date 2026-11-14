# Run 6: hardening and the gate

This run makes the site safe to send to someone, and gives every later run a pass or fail check. It can run at any time after run 2. Nothing a visitor sees in the normal case should change.

Read `CLAUDE.md`, `prompts/README.md` and `AUDIT.md` first. `AUDIT.md` lists the findings by id, with file, cause and fix. Work the way `prompts/README.md` says, but there are no art rounds in this run: the look must stay as it is.

## Part 1: the gate

Build `tools/verify.mjs` and add `"verify": "node tools/verify.mjs"` to `package.json`. It starts its own server like `tools/visit.mjs`, runs headless Chrome on the real GPU, prints one line per check (`PASS` or `FAIL`, the name, the measured value) and exits with 1 if any check fails. It takes no screenshots. Keep it under two minutes.

Checks, each one a hard assertion:

1. The room loads with no console error and no page error.
2. Every request goes to the site itself, `fonts.googleapis.com` or `fonts.gstatic.com`.
3. At 1920x1080 the wide shot holds 55 fps or more.
4. After the flight, all four values of `window.studio.arrival` are under 0.1 in size.
5. Inside with no window open, Escape returns to the room. With a window open, Escape closes it and the mode stays `screen`.
6. "Open case" on a shelf card ends inside with the address `#cases/<that project's id>`.
7. Alone (`os/index.html`): every id in `os/apps/apps.json` opens by its address and shows a window with a title.
8. Alone: with Tab only, every button and link on the idle desktop and in each program is reached.
9. Alone: a window dragged far past each edge stays fully on the screen. Full size and back returns it to where it was.
10. Alone at 1366x768, 2560x1080 and 390x844: no horizontal scroll, the top window lies inside the window of the browser.
11. Alone, idle: `document.getAnimations().length` is 0 and no element has a `backdrop-filter`.
12. Every project in `content/projects.json` appears in the case list and its case study loads.
13. Markup stays text. Serve changed content to the page with Playwright's `page.route`: a project whose title, summary and case study contain `<img src=x onerror="window.__hit=1">`, and a case study with the link `[x](javascript:window.__hit=1)`. Open the list and the case, click every link in the case. `window.__hit` must stay undefined and the page must contain no `img` with an `onerror` attribute.
14. Any shown project with `placeholder: true` fails the run, unless it was started with `--allow-placeholders`. Until the real content is in, run it with that option.
15. If `plain/` exists: `node tools/build-plain.mjs --check` passes.

When it works, add one line to "Every run" in `CLAUDE.md`: `npm run verify -- --allow-placeholders` must pass.

## Part 2: the findings

Fix these from `AUDIT.md`, in this order. After each one, run the gate.

- **H1** A calm failure message with a link to `plain/` when WebGL is missing or a file does not load. Test it: block `room/room.glb` with `page.route` and take a screenshot. Add this as check 16 of the gate.
- **H3** Keyboard access to the room: real buttons for the screen and for each shelf object. They may be invisible until focused, but they must be visible when focused, in the room's type. Add as check 17: with the keyboard only, reach the desktop and open a shelf card.
- **M3** `prefers-reduced-motion` in the room: no drift, no parallax, a short fade instead of the flight. The arrival must still be exact.
- **L1, L2, L3** The three small holes in `os/lib/markdown.js` and `os/shell.js`. Extend check 13 with an address that starts with a control character, and add a malformed address (`#%E0%A4%A`) to check 7.
- **L4** `tools/serve.mjs`: the folder check and dot files.
- **L5, L6, L8** as written in the audit.
- **M5** A Content-Security-Policy as a `<meta>` on `index.html` and `os/index.html`. `default-src 'self'`, styles from the site and `fonts.googleapis.com`, fonts from `fonts.gstatic.com`, images from the site, `data:` and `blob:`, `connect-src` the site and `blob:`, `object-src 'none'`, `base-uri 'self'`. Scripts from the site only: move the inline clock script of `os/index.html` to `os/clock.js`, loaded at the same place as a plain script so the time is still set before the first paint, and allow the import map in `index.html` by its sha256 hash. Write beside the import map that the hash must be made again when the map changes, and how. Chrome prints the needed hash in the console when it refuses a script. The gate's check 1 catches a wrong policy.
- **M1** Description, Open Graph and Twitter tags, a small SVG favicon. The picture is a 1200x630 crop of the wide shot, saved in the repository. Text from `content/profile.json` only.

Leave **M2** (load size), **M6** (which files are published) and **M7** (handled by check 14) for me. For M2 only measure: report the transferred bytes of the first load and how long the room takes to show.

## Hard rules

- The look does not change. Compare `npm run visit` screenshots from before and after: wide, desk, fly-end, the case list, one case. Any visible difference is a bug in this run, apart from the new focus styles.
- `room/main.js` may change for H1, H3, M3 and L5 only. Keep the three messages as they are.
- No new dependency. No build step.

## Process

1. Gate first, findings second.
2. Update `room/README.md`, `os/README.md` and `AUDIT.md`: mark each fixed finding with the commit that fixed it, do not delete it.
3. Leave the work uncommitted. Final reply, five lines or fewer: which findings are fixed, which are not and why, the gate's result.
