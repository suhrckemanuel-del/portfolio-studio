# Run 7: objects you can read

Quality is the goal. Today the shelf holds six abstract shapes (stack, tower, prism, cube, ring, sphere). In the wide shot they are small coloured marks at the far right of the room, and nothing about them says what the work is. A visitor should be able to look at the shelf and guess each project before clicking: a small solar panel, a tray of letters, a radar dish. And they should know there is something to click.

Read `CLAUDE.md`, `prompts/README.md` and `room/README.md` first, and work the way `prompts/README.md` says. This run is for Fable: it touches the look of the room.

## What you build in this run

1. **Six recognisable objects** in the kit in `room/shelf.js`, one per project, and the `object.shape` names in `content/projects.json` switched to them. They are desk objects in the room's own style: simple solid forms, the same matte material and slot light (`probes.json`), no texture maps and no imported models. A well-made architectural model, not a toy and not a game icon.

   | Slot | Project (`id`) | Object |
   | --- | --- | --- |
   | `shelf-1` | Two-roof solar bond (`solar-bond`) | A small tilted solar panel on a stand, with a short stack of tokens beside it |
   | `shelf-2` | Client outreach system (`client-outreach`) | A letter tray with a few envelopes, one standing up |
   | `shelf-3` | Contractor search (`contractor-search`) | A small house with a toolbox in front of it |
   | `shelf-4` | Evidence agent (`evidence-agent`) | A closed file folder with a magnifying glass resting on it |
   | `shelf-5` | BDR pipeline (`bdr-pipeline`) | A funnel on a short stand |
   | `shelf-6` | Funding radar (`funding-radar`) | A radar dish on a small base, turned towards the window |

   These are suggestions. If an object reads badly at shelf size, find a better one for the same project and say why in the final reply. Each must be clear from the `shelf` shot. Keep the existing size limits (under 0.30 wide and 0.38 tall), or change them and the README together if the slots allow more.

2. **A name with each object.** A small plaque on the plinth, or a label in the same style as the shelf card, with the project's `title` from `content/projects.json`, readable in the `shelf` shot at 1920x1080 and at 1366x768. No project text in code: the label reads the title from the data. Use the site's type (Instrument Sans, IBM Plex Mono) and wait for the fonts before drawing text.

3. **A reason to look at the shelf.** In the wide shot the shelf is easy to miss. Make it findable without a hover: for example the line under the name says how many projects are on the shelf, or the objects catch a little more light. No arrows, no pulsing, nothing that moves on its own.

The old abstract shapes stay in the kit (a project added later may use one). Colours stay as they are: odd slots orange, even slots blue.

## Rules

- Contract 2 holds: a project picks its object by name from the kit. Adding a project must still need no scene edit.
- 60 fps at 1920x1080 with `--uncapped` close to today's figure. Merge each object's parts into one geometry per object, as the kit does now. Keep triangle counts modest.
- Hover and selection (lift, card) keep working for every object. Check that each object's hit box covers its new outline.
- The card (`openCard`) and "Open case" are unchanged.
- Do not touch the bake, the light maps, the camera shots or the desktop.

## Process

1. `npm run visit -- --tag before`. Read `before-wide`, `before-shelf` and `before-card`.
2. Build all six objects and the labels in one go, then make them correct.
3. Five improvement rounds. In each, read `wide`, `shelf` and `card` at full size, and `node tools/visit.mjs --tag rN --slot K` for at least two other slots. Typical weak things: an object that reads as a different thing, a label that is too small or collides with the object, a dark object lost against the shelf back, parts that float above the plinth, a silhouette that only works from the front.
4. Check 1366x768, 2560x1080 and 390x844 (`--width --height`).
5. Update `room/README.md` ("Add a shelf shape") and the shape names in `content/projects.json`. Leave the work uncommitted and report in five lines, flaws included.
