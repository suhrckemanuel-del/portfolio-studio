# How a run works

This is the working method that produced runs 1 and 2. Follow it step by step and a run by another model comes out at the same level. The run's own prompt says what to build. This file says how to work.

Start a run in a fresh session with: "Read `prompts/<file>` and do exactly what it says."

## The runs

| File | What | State |
| --- | --- | --- |
| `01-room.md` | The room, baked light, camera, flight into the screen | Done |
| `02-desktop.md` | The desktop shell, three programs, the link to the room | Done |
| `03-evidence-agent.md` | The demo program | Next |
| `04-plain-page.md` | The fast page for phones and for readers that are models | Open. Run 8 built most of it: every piece has a page that reads without JavaScript (`/work/<id>/`, templates in `tools/lib/templates.mjs`, Markdown in `tools/lib/markdown-html.mjs`) and `/work/` lists them. Rewrite this prompt to build on that (print and dark styles, the profile, `/plain/`) instead of a second generator. |
| `05-light-states.md` | Night and dawn | Open |
| `06-hardening.md` | Fixes from `AUDIT.md` and the pass or fail gate | Open. Can run at any time, and the earlier the better: every later run profits from the gate. |
| `07-shelf-objects.md` | Recognisable shelf objects with names, for Fable | Done 10 Dec 2026 (run on Opus), committed 11 Dec 2026 |
| `08-site-base.md` | The base: online, secure, a shareable page per piece, one content model for case studies, demos, videos, memos and a library | Done 11 Dec 2026. Online once the owner has done the steps in the root `README.md`, "Going online". |
| `review.md` | Review of a finished run, in a fresh session | After every run |

Real case studies are in (8 December 2026): five projects, facts taken only from `career/evidence-ledger.yaml` in the second-brain vault, with its "do not claim" notes kept. The profile text and a final art pass are not written as prompts yet.

## Adding a piece, and putting it online (since run 8)

- A case study, demo, video, memo or library item is one entry in `content/projects.json` and its files. `content/README.md` lists the fields of each kind, with a worked example. A demo is first a program: `os/README.md`, "Add a program" and "The rule for demos".
- `npm run validate`, then `npm run build`, then `npm run smoke`. All three must pass: they are the same gate GitHub Actions runs before every deploy. `npm run preview` shows `dist/` as the host serves it, CSP included.
- Push to a branch: the workflow deploys a preview address of its own. Merge to `main`: it goes live. The owner's one-time steps are in the root `README.md`, "Going online".
- A run that changes what goes online (a new kind of file, a new host the page talks to) changes `tools/build.mjs` (the allow-list, `_headers`) and `tools/smoke.mjs` with it.

## The loop

### 1. Read before you design

- `CLAUDE.md`, the run's prompt, and the `README.md` of every folder you will touch.
- The code you build on. Read the whole file, not a search hit.
- Run `npm run visit -- --tag before` and read the screenshots. You need to know what the site looks like before you change it, and you need the frame rate from before.

### 2. Decide in words, then build all of it

Write down, for yourself, in a few lines: what the visitor sees first, where each control lives, what it looks like at each window size the prompt names. Settle open choices now and take the simplest one that fits the contracts. Then build a complete first version in one go. Do not polish a part while other parts are missing.

### 3. Make it correct before you make it good

Run `npm run visit` (and `npm run verify` once run 6 has built it). Fix every error and every wrong number before you judge any picture. Zero console errors, the arrival under 0.1 px, 60 fps, no host other than Google Fonts.

### 4. Improvement rounds

The prompt says how many. Five is the usual number. One round is:

1. Run the visit with a new tag (`--tag r3`).
2. Read every screenshot the prompt names, at full size. Not a sample.
3. Judge as a harsh art director who compares with the best product interfaces on the web. Write down the three weakest things. Each one must be something a viewer can see, with the reason it is weak.
4. Fix those three. Nothing else.
5. Go to 1.

What weak has looked like so far:

- A window or panel that is half empty.
- The same control shown twice at once.
- Two edges that almost line up, or a sliver of something showing behind something else.
- Anything that reads as a copy of Windows, macOS or a phone home screen.
- Text under 12 px. Two rules directly above each other.
- A layout that only works at 1920x1080, or only with four projects. Think of one project and of six.
- Anything that changes at the moment the page takes over from the 3D screen.
- Something that can only be found by hovering.
- A camera move that passes through an object. Take screenshots during the move, not only at its ends.

Stop when one more round would not show to a viewer, or at the time limit in the prompt.

### 5. Probe what screenshots do not show

Write a throwaway Playwright script in `tools/` (import from `playwright` as `tools/visit.mjs` does), print JSON, and delete the script before you finish. Probe at least:

- Tab order from the top of the page: every control is reached, in a sensible order.
- Escape at every depth.
- Every address the page accepts, one malformed address, and one that names nothing.
- Dragging a window far past every edge. Full size and back.
- Two things open at once.
- For anything that shows content: text with markup in it must appear as text.

### 6. Sizes and speed

- `npm run visit -- --width 1366 --height 768`, `--width 2560 --height 1080`, `--width 390 --height 844 --slot 2`. Read those screenshots too.
- Anything under `os/` also alone: `node tools/check.mjs --path "os/index.html#<address>" --name <name>`.
- `npm run visit -- --uncapped` and compare `fpsWide` with the number from step 1. Under 55 fps capped at 1920x1080 means: make it cheaper before you add anything.

### 7. Write for the next model

Update the `README.md` of each folder you changed: how to add one more of what you built, what must not break, known limits. Short, plain, with one worked example. The reader is a less capable model.

### 8. Hand over

- Leave the work uncommitted unless the prompt says otherwise.
- Final reply in five lines or fewer: what the visitor sees, how to use it, what you changed outside your own folder, any known flaw. State flaws and anything you did not check. Never report a check you did not run.

### 9. Review in a fresh session

The model that built a run is the wrong one to review it. Open a new session and say: "Read `prompts/review.md` and do exactly what it says. The run is `prompts/<file>`." Fix what it finds, then commit.

## Shell notes for this machine

- Python hangs in Git Bash. Use `node` for scripts.
- Heredocs that contain backticks or backslash escapes fail. Write files with the editor tool, not with `cat <<EOF`.
- Blender is not on the PATH. The full path is in `CLAUDE.md`.
- `shots/` is not in git. Screenshots are for reading, not for keeping.
