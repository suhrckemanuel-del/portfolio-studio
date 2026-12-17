# Content

All words and facts of the site. The room, the site in the monitor and the built pages read these files; no project text lives in code (contract 1 in `CLAUDE.md`). This README is not published.

| File | What it holds |
| --- | --- |
| `projects.json` | Every piece: case studies, demos, videos, memos, library items, trainings, pastimes. One entry each. |
| `profile.json` | Facts about the owner. Empty fields stay off the site. |
| `site.json` | Where the site is online (`url`). Used for link previews, the sitemap and `llms.txt`. |
| `colophon.md` | How the site was made. |
| `cases/<id>.md`, `memos/<id>.md`, `videos/<id>.md`, `library/<id>.md` | The texts. Make the folder when you add the first one. |

The rules of the model live in code in one place, `os/lib/pieces.js`, read by the room, the site and the tools.

## The model

Every entry has these fields:

| Field | Required | What |
| --- | --- | --- |
| `id` | yes | Lower case letters, digits, dashes. It is the address: `/work/<id>/` (`/library/<id>/` for library items, `/teaching/<id>/` for trainings). Never change it once shared. |
| `kind` | yes | `case`, `demo`, `video`, `memo`, `library`, `training` or `life`. |
| `title` | yes | Sentence case. |
| `summary` | yes | One or two sentences, under 320 characters. It is also the text of the link preview. |
| `year` | yes | A number, `2026`. A `life` entry may leave it out. |
| `code` | no | 2 to 4 capitals, `SOL`. Shown in lists and on the preview image. Unique. |
| `role`, `type`, `stack` | no | Shown as facts. `type` is a free word (`Finance case`); `stack` a list. |
| `tags` | no | A list, not shown yet. |
| `links` | no | `[{ "label": "Code", "url": "https://..." }]`. https only. They open in a new tab. |
| `object` | no | `{ "slot": "shelf-1", "shape": "solar" }`: puts the piece on the shelf in the room. Only entries with an `object` are on the shelf. Slots `shelf-1` to `shelf-6`, shapes from the kit in `room/shelf.js`. A `life` entry stands in the bookcase instead: slots `case-1` (top) to `case-5` (bottom), at most two to a row, shapes from the kit in `room/bookcase.js`. |
| `draft` | no | `draft: true`: written but not yet checked by the owner. Shown only with `?drafts` in the address (room and site), left out of the build and out of the published `projects.json`. What a draft still lacks is a note in `npm run validate`, not an error. Remove the field once the owner has said yes. |
| `public`, `placeholder` | no | `placeholder: true` fails `npm run validate`, so dummy data never goes online. |

And the fields of their kind:

| Kind | Field | Example |
| --- | --- | --- |
| `case` | `caseStudy`: the Markdown text. `demo` (optional): a program in `os/apps/`. | `"caseStudy": "content/cases/solar-bond.md"` |
| `demo` | `demo`: the program that is the demo. `caseStudy` (optional): a write-up. | `"demo": "os/apps/evidence-agent"` |
| `video` | `video`: `{ file or url, transcript, poster, length }`. `transcript` is required: a video must be readable. `file` is a path in `content/` (an .mp4, kept small), `url` an https address elsewhere. | `"video": { "url": "https://...", "transcript": "content/videos/lbo-in-ten.md", "length": "9 min" }` |
| `memo` | `memo`: the Markdown text. | `"memo": "content/memos/why-evidence-first.md"` |
| `library` | `library`: `{ topic, level, format, notes, file, url }`. `level` is `introductory`, `intermediate` or `advanced`. `format` is `course`, `notes`, `model`, `slides`, `reading list`, `exercise`, `workshop` or `book`. At least one of `notes` (Markdown), `file` (a path in `content/`, offered as a download) or `url`. | `"library": { "topic": "Finance", "level": "intermediate", "format": "model", "file": "content/library/lbo.xlsx", "notes": "content/library/lbo.md" }` |

| `training` | `training`: the same fields as `library`, plus `audience`, `length` and `licence` (all optional). `licence` is one of `CC BY 4.0`, `CC BY-SA 4.0`, `CC BY-NC 4.0`, `CC0 1.0`; with one, the page says the training is free to reuse under it. Only set a licence the owner chose. | `"training": { "topic": "AI", "level": "introductory", "format": "slides", "audience": "Consultants", "length": "25 minutes", "file": "content/teaching/answer-first.pdf", "licence": "CC BY 4.0" }` |
| `life` | none: `title` and `summary` say it. `object` puts it in the bookcase. | `{ "id": "basketball", "kind": "life", "title": "Basketball", "summary": "...", "object": { "slot": "case-1", "shape": "basketball" } }` |

Texts are Markdown with `##` sections (they are numbered and set beside their text). The title, summary and facts come from `projects.json`: do not repeat them in the file. A transcript starts with its first section, not with a heading "Transcript" (the page adds that). Images sit next to the file: `![Alt](img/chart.png "Caption")`.

Where each kind appears:

| Kind | In the list of work | In the site in the monitor | Its own page |
| --- | --- | --- | --- |
| `case` | yes | Case studies, `#cases/<id>` | `/work/<id>/` |
| `memo`, `video` | yes | the reader, `#cases/<id>` | `/work/<id>/` |
| `demo` | yes | its program, `#<program>/<id>` | `/work/<id>/` |
| `library` | no; a book in the bookcase | Library, `#library/<id>` | `/library/<id>/` |
| `training` | no; on the laptop in the room | Teaching, `#teaching/<id>` | `/teaching/<id>/` |
| `life` | no; an object in the bookcase | About, "Beyond work" | none; a line on `/work/` |

## Add a piece

Worked example, a memo:

1. Write `content/memos/why-evidence-first.md`, sections under `##`.
2. Add to `projects.json`:

```json
{
  "id": "why-evidence-first",
  "kind": "memo",
  "code": "WEF",
  "title": "Why evidence first",
  "summary": "Agents that show their source get approved faster than agents that sound sure.",
  "year": 2026,
  "memo": "content/memos/why-evidence-first.md"
}
```

3. `npm run validate`. It names the entry and the field if anything is wrong.
4. `npm run build`, then `npm run preview` and open `http://127.0.0.1:4174/work/why-evidence-first/`. Look at `dist/og/why-evidence-first.png`: that is the link preview.
5. Commit and push. The workflow checks, builds and deploys it (see `README.md` in the root, "Going online").

A demo: build the program first (`os/README.md`, "Add a program"; the demo rules are there), then add an entry with `"kind": "demo"` and `"demo": "os/apps/<program>"`. A library item: as the memo, with `"kind": "library"` and the `library` object; a file goes in `content/library/`.

## What the check refuses

`npm run validate` fails on: a missing field, a file that does not exist, a slot used twice, a shape not in the kit, a link that is not https, a placeholder, an email address, a phone number or a revenue or usage figure anywhere in `content/`, and a key-shaped string anywhere in the repository. A line that is a false alarm can carry the words `validate: allow` and a reason. Use it rarely, and never for a real key.

Facts follow `CLAUDE.md`: only confirmed facts, client and employer work anonymized and on synthetic data. The one exception, the owner's choice of 11 December 2026: 180 Degrees Consulting Delft & Rotterdam, the owner's own organisation, is named in the client outreach case.
