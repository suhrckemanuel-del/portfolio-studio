# Run 5: night and dawn

Quality is the goal. Dusk is the opening picture and stays the default. Night and dawn are the same room at two other hours, and each must stand beside dusk as a picture, not as a variant.

Read `CLAUDE.md`, `prompts/README.md` and `room/README.md` first. The section "Add a light state" in `room/README.md` is the procedure. Contract 3 holds: a new state is a new bake of the same scene, with no page code change.

## What you build in this run

`room/light/night/` and `room/light/dawn/`, by adding two entries to `STATES` in `blender/build_room.py` and baking. You do not change geometry, materials, cameras, the page code or the desktop.

## The two states

- **Night.** No sun. The sky is near black with a deep blue band low down and a faint warm city glow at the horizon. The lamp and the screen carry the room: a warm pool on the desk, blue from the monitor, the rest falling into dark. The city's lit windows are the picture outside.
- **Dawn.** The sun is low on the other side of dusk: cool and pale, pink to pale gold at the horizon, blue grey above. The lamp is still on but weak against the daylight. The room is brighter and calmer than at dusk.
- Two colours only, as everywhere: warm orange and one cool blue. No green, no purple cast on the walls.

## Rules

- Geometry must not change. All states share `room.glb` and its light map layout. If you move anything, every state must be baked again, so do not.
- Each Blender job under 10 minutes. Try with `--quality draft` (45 seconds) until the look is right, then one final bake per state.
- Final values go in `STATES[<state>]['page']` in the script. Do not hand-edit `light.json`.
- The screen keeps its colour (`screen_color`). The desktop wallpaper was matched to it.
- If the skyline needs different values per state (window brightness, haze), they belong in `page` and must already be read by the page code. If the page code does not read what you need, stop and say so in the final reply. Do not add page code in this run.

## Process

1. Follow `prompts/README.md`. Before you start: `npm run visit -- --tag dusk`. These eight room shots are the standard.
2. For each state: draft bakes until the wide shot is right, then the final bake, then `node tools/visit.mjs --tag night` after adding a `--light` option to `tools/visit.mjs` that appends `&light=<state>` to the address. That option is the only tool change.
3. Five improvement rounds per state. In each round put the state's wide, desk, shelf and card shots beside the dusk ones. Name the three weakest things. Typical ones: a wall that goes flat grey, a floor with no light pool, shelf objects that turn muddy (their light comes from `probes.json`), a skyline that no longer matches the sky, noise in the dark parts of a night bake (more samples for that layer).
4. Frame rate and arrival must be what they are at dusk. Check `?light=night&view=screen` and `?light=dawn&view=screen`: the screen must look the same as at dusk.
5. Add to `room/README.md`, under the light state section: the two states, their bake times, and anything the next state would need.
6. Leave the work uncommitted. Final reply, five lines or fewer, and say which state is the weaker one and why.
