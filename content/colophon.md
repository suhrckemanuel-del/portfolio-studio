# How this site was made

This site was built with an AI agent, Claude by Anthropic. It worked from written build prompts, one per run, and checked its own work by reading screenshots. The prompts are kept in the repository.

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
- Both come from Google Fonts. That is the only request this site makes to another server.

## Checks

- Every run was checked in headless Chrome with Playwright: screenshots, frame rate and console errors.
- The target is 60 frames per second at 1920 by 1080.
