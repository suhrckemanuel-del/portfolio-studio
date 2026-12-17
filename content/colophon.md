# How this site was made

This site was built with an AI agent, Claude by Anthropic, over several runs. It worked from a written build prompt for each run and checked its own work by reading screenshots. The prompts are kept in the repository.

The agent drafted the case studies from my records of what I did, and they were checked against those records and, for one tool, its code and output. Anything those records do not support was left out.

## The room

- Drawn in the browser by three.js 0.187, which is served from this site.
- The geometry is built by one Python script in Blender 5.3. No model was edited by hand.
- The light is baked with Cycles on the graphics card and stored as light maps, one set per light state.
- The sky and the city outside the glass are drawn live.

## The site on the screen

- Plain HTML, CSS and JavaScript modules. No framework and no build step.
- The monitor shows this site as a real web page, not as a picture of one.
- Each page of the site is one folder that registers itself.
- Case studies are Markdown files, shown by a small reader written for this site.

## Type

- Instrument Sans for text and IBM Plex Mono for labels.
- The plain page uses IBM Plex Sans.
- All three come from Google Fonts. That is the only request this site makes to another server.

## Checks

- Every run was checked in headless Chrome with Playwright: screenshots, frame rate and console errors.
- The target is 60 frames per second at 1920 by 1080.
