# Run 4: the plain page

Quality is the goal, and here quality means speed and clarity. This page is what a phone gets, what a locked-down office laptop gets when the room cannot run, and what a language model gets when someone asks it to read my site. It must be complete without the room.

Read `CLAUDE.md` and `prompts/README.md` first, and work the way `prompts/README.md` says.

## What you build in this run

`plain/`, a script that writes it, and two small links from the room. You do not change the look of the room or the desktop.

## The page is written by a script

A reader that is a model does not run JavaScript. So the text must be in the HTML file itself. And contract 1 says all words live in `content/`. Both hold if the page is generated:

- `tools/build-plain.mjs` reads `content/projects.json`, `content/profile.json`, `content/cases/*.md` and `content/colophon.md` and writes `plain/index.html` and one `plain/<project id>.html` per project. `npm run plain` runs it.
- The files in `plain/` are committed, and they start with a comment: generated, do not edit, change `content/` and run `npm run plain`.
- `node tools/build-plain.mjs --check` writes nothing and fails when `plain/` is not what the script would write. This is how a stale page is caught.
- The script needs a Markdown to HTML step in Node. `os/lib/markdown.js` builds DOM nodes and does not run in Node. Write a small second function that returns an HTML string with all text escaped, in `tools/`, and keep the two readers' rules the same. Say in both files that the other exists.

## The pages

- `plain/index.html`: name, focus, whatever else `profile.json` holds (empty fields stay off the page), then every project as a short block (code, title, type, year, role, stack, summary) with a link to its page, then the colophon. A link to the room: "Open the studio".
- `plain/<id>.html`: the facts, then the case study.
- Semantic HTML: one `h1`, real headings in order, `main`, `nav`, lists, `dl` for facts. A model and a screen reader should both get the structure.
- A description in `<meta name="description">` built from the profile's facts.
- Works with JavaScript off. No script at all unless you can name what it is for.
- One small style sheet, the two fonts of the site, the same blue, orange and neutrals. Dark and light by `prefers-color-scheme`. A print style: black on white, no navigation, links written out. People print these.
- Under 100 KB per page without fonts. Readable at 320 px width. Line length under 75 characters.

## The two links from the room

In `index.html` and `room/main.js` make only these changes:

1. `<link rel="alternate" type="text/html" href="plain/">` in the head, so readers that look for another form find it.
2. Nothing else if `AUDIT.md` finding H1 is still open. If run 6 has built the failure message, check that its link points to `plain/`.

## Hard rules

- No project text typed into the script or the template. Interface words only ("Role", "Year", "Open the studio").
- Only confirmed facts. Placeholders stay marked as they are in `content/`.
- The only network request is Google Fonts.
- Say plainly that the site was built with an AI agent (it is in the colophon).

## Process

1. Follow `prompts/README.md`. Screenshots: `node tools/check.mjs --path "plain/" --name plain` and `--path "plain/pipeline.html"`, each at 1920x1080, 390x844 and 320x700.
2. Five improvement rounds. Judge it against the best plain text sites and printed CVs, not against the room.
3. Probe: JavaScript off (Playwright `javaScriptEnabled: false`), the print style (`page.emulateMedia({ media: 'print' })`), every link resolves, `--check` fails after you edit a content file and passes after `npm run plain`.
4. Write `plain/README.md`: three lines. It is generated, how, and what to change instead.
5. Leave the work uncommitted. Final reply, five lines or fewer.
