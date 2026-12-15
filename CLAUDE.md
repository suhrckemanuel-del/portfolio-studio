# Portfolio studio

A portfolio you can walk into: a high-rise studio at dusk in three.js with baked light. A computer on the desk switches on, the camera flies into its screen, and a calm personal website on the screen holds the case studies, demos and CV. A plain page carries the same content for phones.

Audience: hiring managers for AI strategy and founder's associate roles first, venture and private equity second. Professional and precise, never a game or a toy. Impressive in 5 seconds, useful in 30.

## Layout

- `index.html`: the 3D room (entry file).
- `room/`: room code, glTF, baked light textures. `room/light/<state>/` holds one set of baked maps per light state (`dusk` first; `night`, `dawn` later).
- `blender/`: Python scripts that build and bake the room. No hand-edited .blend work. Blender 5.3 is at `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe` (not on the PATH); Cycles bakes on the RTX 2060 Super via OptiX.
- `os/`: the website inside the monitor, plain HTML/CSS/JS. `os/apps/<id>/` is one program (a page of the site), listed in `os/apps/apps.json`. `os/lib/markdown.js` is the Markdown reader. See `os/README.md`.
- `plain/`: the fast text-first page for phones and for readers that are models.
- `content/`: all words and facts. `projects.json`, `profile.json`, `cases/<id>.md`, `colophon.md`.
- `vendor/three/`: local three.js 0.187 (`three`, `three/addons/` via the import map). No CDN.
- `tools/serve.mjs`: local server. `tools/check.mjs`: headless Chrome on the real GPU, screenshots to `shots/`, frame rate, console errors. `tools/visit.mjs` (`npm run visit`): the scripted visit, all standard screenshots of the room and the site in one run.
- `prompts/`: the build prompts, one per run. `prompts/README.md` is the working method, `prompts/review.md` the review.
- `AUDIT.md`: open findings, by id.

## Contracts

1. **Content is data.** The room, the site in the monitor and the plain page all read `content/projects.json` and `content/profile.json`. No project text is written into scene or app code. Adding a project means adding one entry, never editing the 3D scene.
2. **Shelf slots.** The glTF has empties named `shelf-1` to `shelf-6`. A project's `object.slot` places its object, and `object.shape` picks one from a fixed kit of shapes built in code.
3. **Light states.** Every baked surface takes its light map from `room/light/<state>/`. `?light=<state>` selects one. Adding a state is a new bake of the same scene, with no code change.
4. **The screen is a web page.** The monitor shows `os/index.html` as real HTML, never as a texture. Once the camera is inside, it fills the window at full resolution.
5. **Programs register themselves.** Each `os/apps/<id>/app.js` exports `{ id, title, icon, open(windowEl, content) }`. The shell lists whatever is registered.
6. **URL controls.** `?t=<seconds>` freezes time, `?view=<name>` picks a camera (`wide`, `desk`, `shelf`, `screen`), `?light=<state>` picks the light.

## Rules

- Only confirmed facts. Empty fields in `profile.json` stay off the site. No usage numbers, revenue, email or phone.
- Client and employer work appears only anonymized and on synthetic data.
- Sentence case, real words, no lorem ipsum, no emoji as icons.
- The only network request the finished page may make is Google Fonts.
- Target 60 fps at 1920x1080. Pixel ratio capped at 2. Lower the internal resolution when frames run long.
- Sound starts muted behind a clear "Enable sound" control.
- Say plainly that the site was built with an AI agent. No "one prompt" claims.
- Check visual work with `npm run check` and read every screenshot before calling it done.

## Every run

Work the way `prompts/README.md` says. In short:

1. Read this file, the run's prompt and the README of each folder you touch. Run `npm run visit -- --tag before` and read the screenshots.
2. Build a complete first version, then make it correct: no console errors, arrival under 0.1 px, 60 fps, no host but Google Fonts.
3. Improvement rounds: run the visit, read every screenshot, name the three weakest things, fix them, repeat.
4. Probe behaviour with a throwaway script. Check 1366x768, 2560x1080 and 390x844.
5. Update the READMEs for the next model. Leave the work uncommitted and report in five lines, flaws included.
6. A fresh session reviews with `prompts/review.md` before anything is committed.

## Who does what

Fable: the room, the bake pipeline, the camera, a final art pass. Opus and Sonnet: programs, content, the plain page, extra light states, fixes. Runs 3 to 6 in `prompts/` are written for Opus. The look of the room is settled. The site in the monitor was redesigned by the owner's choice on 11 Dec 2026 (light paper, see `os/README.md`); that look is now settled too: later runs build inside it and do not restyle it.
