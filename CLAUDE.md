# Portfolio studio

A portfolio you can walk into: a high-rise studio at dusk in three.js with baked light. A computer on the desk switches on, the camera flies into its screen, and a small working desktop holds the case studies, demos and CV. A plain page carries the same content for phones.

Audience: hiring managers for AI strategy and founder's associate roles first, venture and private equity second. Professional and precise, never a game or a toy. Impressive in 5 seconds, useful in 30.

## Layout

- `index.html`: the 3D room (entry file).
- `room/`: room code, glTF, baked light textures. `room/light/<state>/` holds one set of baked maps per light state (`dusk` first; `night`, `dawn` later).
- `blender/`: Python scripts that build and bake the room. No hand-edited .blend work. Blender 5.3 is at `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe` (not on the PATH); Cycles bakes on the RTX 2060 Super via OptiX.
- `os/`: the desktop inside the monitor, plain HTML/CSS/JS. `os/apps/<id>/` is one program.
- `plain/`: the fast text-first page for phones and for readers that are models.
- `content/`: all words and facts. `projects.json`, `profile.json`, `cases/<id>.md`.
- `vendor/three/`: local three.js 0.187 (`three`, `three/addons/` via the import map). No CDN.
- `tools/serve.mjs`: local server. `tools/check.mjs`: headless Chrome on the real GPU, screenshots to `shots/`, frame rate, console errors.
- `prompts/`: the build prompts, one per run.

## Contracts

1. **Content is data.** The room, the desktop and the plain page all read `content/projects.json` and `content/profile.json`. No project text is written into scene or app code. Adding a project means adding one entry, never editing the 3D scene.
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

## Who does what

Fable: the room, the bake pipeline, the camera, the look of the desktop shell, a final art pass. Opus and Sonnet: programs, content, the plain page, extra light states, fixes.
