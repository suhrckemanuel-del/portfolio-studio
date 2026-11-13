# Run 1: the room, the light and the camera

Quality is the goal. This is the opening picture of my portfolio site, and a hiring manager will judge it in five seconds. Take the time that quality needs, and spend it on looking at renders and fixing what is weak.

Read `CLAUDE.md` first. It holds the folder layout and six contracts that this build must follow. The folder is already set up: three.js 0.187 is in `vendor/three/`, `npm run serve` starts a local server, and `npm run check` runs headless Chrome on the real GPU (an RTX 2060 Super), saves screenshots to `shots/` and reports the frame rate. `index.html` is a placeholder cube. Replace it.

## What you build in this run

The room, its baked light, the camera, the shelf objects and the fly into the screen. You do not build the desktop inside the monitor (that is run 2), real case-study text, or the plain page.

## The room

A high-rise studio at dusk, forty floors up. One whole wall is glass from floor to ceiling, with thin dark mullions, and behind it an invented city skyline against a dusk sky: deep blue at the top, through red-orange, to pale gold at the horizon. No real landmarks, no recognisable city, no people.

Inside: a wooden desk with a wide curved monitor and a closed laptop, a desk lamp, a good chair, a low lounge chair, one plant, and a long shelf unit with six clear places for objects. The room should feel calm, expensive and a little aspirational, the kind of place where serious work gets done late. Keep it sparse. Empty floor and clean surfaces read as professional.

Palette: two colours only. The warm orange of the dusk and the lamp, and one cool blue from the sky and the monitor. Everything else is neutral: dark walls, wood, graphite metal.

## Baked light

Build the room in Blender with Python scripts in `blender/`. Light it with the dusk sky through the glass, the warm lamp and the monitor glow. Bake the lighting to textures with Cycles and export glTF plus the baked maps. three.js draws the room with unlit materials, so it looks path-traced and runs at 60 fps.

- Bake diffuse light only. Keep a little live specular on the glass wall, the monitor bezel and the desk edge, so highlights move with the camera.
- Put the baked maps in `room/light/dusk/`. Every baked surface must take its light map from `room/light/<state>/`, chosen by `?light=<state>`, so that night and dawn can be added later as new bakes with no code change. Bake only dusk now.
- Write the bake so one command re-runs it: `blender -b -P blender/build_room.py -- --light dusk`.
- Keep each Blender job under 10 minutes. Test with small sizes and few samples first, and do the full-quality bake once, at the end.
- Blender 5.3 is installed at `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`. It is not on the PATH, so call it by that full path. It runs headless, and Cycles sees the RTX 2060 Super through OptiX and CUDA. Bake on the GPU.

## Live parts on top of the bake

- The skyline is live, not baked: layered buildings with small lit windows, a few of which switch on over time. It must hold up behind glass with a slight reflection of the room.
- The monitor glow that flickers on.
- Dust in the lamp light, and the plant moving slightly.
- Nothing else. One clear effect is better than five.

## The visit

- At load, with no input, the camera drifts slowly so the page looks alive from the first frame.
- The mouse gives a little parallax, within limits. The visitor never controls the camera freely and can never get lost.
- Every camera move is authored like a film shot, with eased timing: `wide` (the opening view of the whole room and skyline), `desk`, `shelf`, `screen`. `?view=<name>` jumps to one, and `?t=<seconds>` freezes time.
- A quiet title and one hint line at the top left. A small "View as page" link that goes to `plain/` (leave the target for later).

## The shelf

Read `content/projects.json`. Each project places one object at its `object.slot` (the glTF has empties `shelf-1` to `shelf-6`) using its `object.shape` from a small kit of shapes that you design and build in code: `tower`, `sphere`, `prism`, `cube`, plus two more of your choice. They should look like one family of desk objects in the two palette colours, each lit by the same baked light.

Hover lifts an object slightly. A click moves the camera to it and opens a card laid out like a spec sheet: code and title at the top, then a grid of role, year, type and stack, then the one-sentence summary and an "Open case" link. The card is HTML over the canvas, sharp at any size. Escape or a click outside closes it and returns the camera. The four entries in the file are placeholders, so judge the layout, not the words.

## The computer

About two seconds after load the monitor flickers on like a tube and shows `os/index.html` as a real web page, never as a texture. For this run, make `os/index.html` a simple placeholder desktop: a wallpaper, a clock and the name from `content/profile.json`.

A click on the monitor flies the camera into the screen until the screen is the whole window. At that point the page is shown at full resolution and takes input directly. Escape, or a small button, flies back out to the room. This transition is the best moment of the site. The edges of the screen must line up exactly as the camera arrives, with no jump, no blur and no change in colour.

## Hard rules

- It fills the window. Target 60 fps at 1920x1080. Cap the pixel ratio at 2, and lower the internal resolution when a frame takes too long.
- No CDN. The only network request the finished page may make is Google Fonts. `npm run check` lists any other host under `externalHosts`.
- CC0 assets from Poly Haven are allowed for the sky and for wood or fabric textures where they clearly raise realism. All geometry is made in code.
- Sound: none in this run.
- Original work only. Sentence case. State only facts from `content/`.
- On a narrow window (under 700 px) the room still loads and frames the monitor. Do not polish the phone view further in this run.

## Process

1. Build a complete first version. Run `npm run check`. Fix every error.
2. Run at least five improvement rounds. In each round take four or more screenshots: the wide view, the desk, an open shelf card, and the middle and end of the fly-in. Read them. Judge them as a harsh art director who compares the picture with the best baked-light rooms on the web. Name the three weakest things. Fix them. Check again.
3. Measure the frame rate. Under 50 fps at 1920x1080: make it faster before you add anything.
4. Stop when one more round would not show to a viewer, or at 110 minutes from your start.
5. Write `room/README.md`, short, for a less capable model that will continue this work: how to re-run the bake, how to add a light state, how to add a shelf shape, and where the camera shots are defined.
6. Final reply, five lines or fewer: what to do in the first five seconds, the best moment and how to reach it, what you used, any known flaw.
