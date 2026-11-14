# Run 3: the evidence agent demo

Quality is the goal. This is the one program on the desktop that shows the work instead of describing it. A reviewer from finance should understand in ten seconds what the agent does and why its answers can be checked.

Read `CLAUDE.md`, `prompts/README.md` and `os/README.md` first, and work the way `prompts/README.md` says. Runs 1 and 2 are done. The desktop shell, the window manager and the three programs work. Do not change them, except for the one line in `os/apps/apps.json`.

## What you build in this run

One program, `os/apps/evidence-agent/`, and its data in `content/demos/evidence-agent/`. You do not build the plain page, new light states or fixes from `AUDIT.md`.

## What the demo is

A reviewer asks a question about a small file of documents. The agent answers in short claims. Every claim carries numbered citations. Selecting a citation opens the source document at the quoted passage, with the passage marked. Where the documents do not support an answer, the agent says "No evidence found" and cites nothing. That last case must be in the demo: an agent that says when it has nothing is the point.

Nothing is computed live. No model runs in the browser and no request leaves the page. The runs are written in advance and played back. Say so in the program, in one calm line that is always visible: "A scripted example on synthetic documents. Nothing is sent anywhere."

## The data (`content/demos/evidence-agent/`)

- `documents/`: six to eight short Markdown documents that belong to one invented case. Suggested case: the credit file of an invented mid-sized manufacturer (extract of an annual report, a covenant certificate, management accounts as a short table in words, a site visit note, two emails, a loan agreement extract). Invented company, invented people, invented numbers that are consistent with each other. No real company, bank, person or product. Half a page each.
- `runs.json`: five or six questions. For each: the steps the agent took (searched for, opened, quoted), and the answer as a list of claims. A claim has text and citations. A citation has a document id and a `quote`.
- Every `quote` must be an exact substring of its document. The program finds the passage by searching for the quote, so a wrong quote cannot be shown as evidence. Add a check to `tools/` (`node tools/check-quotes.mjs`) that fails when a quote is not found, and run it.
- One question has no supported answer. One question has an answer where two documents disagree, and the agent shows both.
- The title, the one-line summary and the facts of the project stay in `content/projects.json`. Do not repeat them in the demo data.

## The program

- Registers as `evidence-agent`, title "Evidence agent", `size: 'wide'`, with an icon in the family of the other three (lines on a 24 unit grid, one part in the accent colour).
- The case study of the project then shows "Open demo" by itself. It passes the project id as `os.arg`. The program also opens from its own icon.
- Three areas: the questions, the answer, the source. Wide: side by side. Narrow (under about 700 px of window width, use a container query as `os/apps/cases/app.css` does): one at a time, with a clear way back.
- Selecting a question plays the steps one after another (about 400 ms each, at once with `prefers-reduced-motion`), then shows the claims. The steps stay readable afterwards as a short log.
- Play only while `document.documentElement.dataset.inside` is `'true'`. Seen from the room, the program is still.
- Selecting a citation shows the document, scrolled to the passage, the passage marked in the accent colour. The citation number is shown on the mark.
- The address follows the view: `#evidence-agent/<question id>`. Use `os.setArg` and `os.onArg`.
- Keyboard: Tab reaches every question, citation and document. Escape is the shell's.

## Hard rules

- All words on screen come from `content/`, except interface labels such as "Questions", "Answer", "Source", "Steps".
- No network request. No model call. No claim about speed, accuracy or use of the real system.
- No real client, employer, person or company. Synthetic data only, and the program says so.
- Use the shared classes of `os/os.css` and `os/lib/markdown.js`. No library.
- Do not change `os/shell.js`, `os/os.css` or the room. If you believe you must, stop and say why in the final reply instead.

## Process

1. Follow `prompts/README.md`. Add to `tools/visit.mjs`: the demo with the first question answered, with a citation open, and the "No evidence found" question.
2. At least five improvement rounds on those three shots plus the same three at 390x844.
3. Probe: every question, every citation opens a marked passage, the address for each question, an unknown question id.
4. Add a short section to `os/README.md`: how to add a question and a document.
5. Leave the work uncommitted. Final reply, five lines or fewer.
