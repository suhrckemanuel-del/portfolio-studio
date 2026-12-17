# plain/

The text-first page: for phones, slow connections, people who cannot use the room, and readers that are models. Same content as the room and the desktop, read from `content/`.

- `index.html` is both template and output. `npm run build:plain` (`tools/build-plain.mjs`) fills three marked places: `<!--build:head-->` (title, description), `<!--build:page-->` (the page, drawn by the page's own `<script id="render">`) and `<script id="data">` (the content as JSON). The page reads fully without scripts and from `file://`.
- Run `npm run build:plain` after every change in `content/`. Running it twice gives the same file. A page left unbuilt shows old text to phones and models.
- Case studies sit in `<details>`, closed by default. The CV link appears only when `profile.json` has a `cv` field (none yet: see `content/README.md`).
- Budget: under 100 KB without fonts. It is about 37 KB now (about 11 KB gzipped). The only outside request is IBM Plex Sans from Google Fonts.
- No email or phone, no usage numbers or revenue (site rules in `CLAUDE.md`). Contact goes through LinkedIn.
- Do not restyle it to look like the desktop. It is meant to be plain.
