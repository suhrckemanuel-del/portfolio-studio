# The room

A baked-light studio drawn by three.js with unlit materials. Blender builds and bakes it from one Python script. The page adds a live skyline, a real web page on the monitor and a camera that moves like a film camera.

Read `CLAUDE.md` in the project root first. Its six contracts hold here.

## Files

| File | What it does |
| --- | --- |
| `../blender/build_room.py` | Builds all geometry in code, bakes the light, writes `room.glb` and `light/<state>/`. |
| `room.glb` | Geometry, material settings (in glTF `extras`), empties `shelf-1` to `shelf-6`. |
| `light/<state>/*.exr` | Light maps. Two atlases (`shell`, `props`) times four layers (`sky`, `sun`, `lamp`, `screen`). |
| `light/<state>/probes.json` | Light at each shelf slot, used to light the shelf objects. |
| `light/<state>/light.json` | Sky colours, layer gains, exposure. Written by the bake script. |
| `main.js` | Entry: loading, input, modes (`room`, `card`, `flying`, `screen`), frame loop. |
| `shots.js` | Every camera position, and the `Director` that moves between them. |
| `materials.js` | The baked material: albedo x light maps + a little live specular. |
| `glsl.js` | Shared uniforms (`U`) and shader code: sky gradient, tone curve. |
| `skyline.js` | Live sky, city and streets outside the glass. |
| `shelf.js` | The kit of shelf shapes and the shelf objects. |
| `screen.js` | The monitor: page behind the canvas, tube switch-on, the exact fit on arrival. |
| `fx.js` | Glass reflection, dust, lamp halo. |
| `room.css` | Title, shelf card, buttons, keyboard buttons, the fallback line. |
| `og.png` | The link preview (Open Graph and Twitter card), 1200x630, the wide shot. |
| `favicon.svg` | The tab icon, used by `index.html` and `os/index.html`. |

Check your work with `npm run visit -- --tag <name>` (add `--uncapped` to see the frame rate without the 60 fps limit: about 880 at 1920x1080 on the RTX 2060 Super). It saves the room shots to `shots/` (wide, shelf, card, desk, three of the flight, back), then the inside of the desktop (case list, one case, About, Colophon, a case opened from the shelf card), and prints frame rate, errors and outside hosts. `npm run check` takes one screenshot of any URL query. Read every screenshot.

## Re-run the bake

```
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b -P blender/build_room.py -- --light dusk
```

- Add `--quality draft` for a 45 second test bake (small maps, few samples). The default is `final`.
- Add `--no-bake` to rebuild only `room.glb` in 8 seconds. Use it after changing geometry positions you do not need lit yet, or material settings.
- Light maps hold light only, no surface colour. So a change to a colour, `spec` or `rough` in the `M = {...}` material table needs `--no-bake` only. A change to geometry or lights needs a full bake.
- The job must stay under 10 minutes. Sizes and samples are in the `Q` table at the top of the script.
- Do not edit `light/<state>/light.json` by hand except to try values. The bake overwrites it. Put final values in `STATES[<state>]['page']` in the script.

## Add a light state (for example night)

No page code changes.

1. In `build_room.py`, copy the `'dusk'` entry of `STATES` to `'night'` and change it: `sky_ramp` (sky colours for the bake), `sun_energy` (0 for night), lamp and screen strength, and `page` (the sky colours and gains the web page uses).
2. Run the bake with `--light night`. It writes `room/light/night/`.
3. Open `/?light=night`.

Geometry must be the same as in the other states, because all states share `room.glb` and its light map layout. If you change geometry, bake every state again.

Loading is in two steps (`main.js`): sky and sun maps first, then the room shows. The lamp map follows and the lamp warms up, then the screen map and the monitor switches on. With `?t=` everything loads before the first frame, so screenshots repeat. Decoding costs about 160 ms per megapixel of light map, which is why the sizes in `Q` are no larger than the light needs.

The four layers are added in the shader: `sky + sun + lamp + screen`, each times its gain from `light.json`. `interior` multiplies all four. The `screen` layer is also multiplied by the monitor's power, which is what makes the glow flicker on.

## Add a shelf shape

1. In `shelf.js`, add one entry to `KIT`. It gets the body colour `c` and returns a list of three.js geometries made with `paint(geometry, c, y, rotationY)`. The object stands on the plinth, so its lowest point is `y = P`. Keep it under 0.30 wide and 0.38 tall.
2. Use the new name as `object.shape` in `content/projects.json`.

Adding a project needs no code: add the entry to `content/projects.json` with a free `object.slot` (`shelf-1` to `shelf-6`) and a shape from the kit. Colour alternates by slot number: odd slots orange, even slots blue.

## Camera shots

All in `shots.js`.

- `SHOTS` holds `wide`, `desk`, `shelf` and `narrow` (used under 700 px width). Each has `pos`, `target`, `fov` (vertical, degrees) and `drift` (how much idle movement and mouse parallax).
- `objectShot(slotPos)` is the close shot for a shelf card.
- The shot into the screen is not in the table. `Monitor.pose(fov)` in `screen.js` computes it so that the page fills the window exactly.
- `Director.go(shot, seconds, easing)` moves the camera. `ease.land` is the curve for the flight into the screen.
- Axes: x right, y up, z towards the back of the room. The glass wall is at z = -3.5. The room is 9 m wide, 7.5 m deep, 3.2 m high.

## How the screen works (do not break this)

- The iframe with `os/index.html` sits behind the canvas, placed in 3D by `CSS3DRenderer`. The screen mesh writes transparent pixels, so the page shows through a hole in the canvas.
- Additive effects (halo, dust, glass) must leave alpha alone. Use the same custom blending as in `fx.js`, or they close the hole.
- The canvas must stay opaque in CSS. Fade the page in with `#veil`, never with canvas opacity.
- The iframe is always laid out at the window size. `Monitor.resize` scales the monitor's height so the screen has the window's proportions (between 1.3 and 2.7).
- The monitor is curved, the page is flat. While the camera flies in, `uFly` goes from 0 to 1 and flattens the monitor (`FLATTEN` in `materials.js`, same formula in `screen.js`).
- On arrival `Monitor.enter()` adds the class `inside`: all transforms are switched off and the page takes input. `window.studio.arrival` reports how far the 3D-placed page was from the window edges at that moment. It should be under 0.1 px.

## The link to the desktop

The room and the page inside the monitor (`os/shell.js`) talk with `postMessage`. Three messages, and no others. Both sides only accept messages from the other window on the same origin. The room's part is in `main.js` (`tell`, `tellInside`, `openCase` and the `message` listener).

| Direction | Message | When |
| --- | --- | --- |
| Room to desktop | `{ type: 'studio:inside', inside: true | false }` | The camera arrives (`arrive`), starts to leave (`flyOut`), and once when the page has loaded. |
| Desktop to room | `{ type: 'studio:leave' }` | Escape with no window open. The room flies out. |
| Room to desktop | `{ type: 'studio:open', app: 'cases', arg: '<project id>' }` | "Open case" on the shelf card. |

- Inside the screen the desktop has the keyboard. Do not attach key listeners to the iframe's window: Escape there first closes windows, and only then leaves.
- "Open case" closes the card, moves the camera to the desk shot and then flies in. The detour is on purpose: the straight line from the shelf to the monitor runs through the plant. The case is opened at the start, so it is already on the monitor while the camera approaches.
- "Back to the room" stays at the bottom right as the way out that always works. The desktop keeps that corner free.

## Keyboard, failure, reduced motion

- **Keyboard.** `#keys` in `index.html` holds real buttons, built by `main.js`: "Open the desktop" and one per shelf object, labelled with the project title from `content/projects.json`. They are clipped to nothing until one of them has keyboard focus (`:focus-visible`), so the mouse visitor never sees them. A button opens the card and puts the focus on "Open case"; Escape closes the card and gives the focus back. After leaving the desktop with the keyboard, the focus lands on "Open the desktop".
- **Escape in the room page while inside the screen** (the visitor tabbed out of the desktop): with a window open, the focus goes back to the desktop instead of leaving. The room reads `data-windows` on the desktop's `<html>` (same origin), so no fourth message is needed.
- **Failure.** No WebGL 2, or `room.glb`, a light file or a content file fails to load: `#fallback` shows one line and a link to `plain/`. Try it with `/?light=nope`. A failure after loading (a missing named node in the glTF) is not caught.
- **Reduced motion** (`prefers-reduced-motion: reduce`): `Director.calm` switches off drift, parallax and the opening push-in, and every camera move, the flight into the screen included, is a cut behind a 0.22 s fade of `#veil` (`cut()` and `travel()` in `main.js`). The arrival measure is the same. Dust and the shelf lift still move a little.
- **Meta tags** in `index.html` are copied from `content/profile.json` (name, headline), because link previews do not run scripts. Keep them in step. `og:image` is relative: make it an absolute address once the host is known, most previewers need that. To renew `og.png`: load `/?t=12` at 1200x630, hide `#hint`, `#links`, `#credit`, `#keys`, screenshot.

## Known limits

- The light map atlas is packed by Blender's Smart UV Project. It is stable for the same geometry, but any geometry change moves islands, so all states need a new bake.
- Floor and desk reflections are computed from the window's position, not traced. Furniture does not appear in them. The floor reflection is dimmed where little sky light reaches.
- Under 700 px width the monitor cannot take the window's proportions, so the page is cropped on the monitor and the canvas fades out at the end of the flight.
