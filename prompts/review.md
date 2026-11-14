# Review of a finished run

You review work that another session built. You did not build it, and that is the point. Find what is wrong or weak. Do not fix anything, do not commit anything. Your output is a list of findings.

I tell you which run it is, for example `prompts/03-evidence-agent.md`. If I did not, ask.

## Read

1. `CLAUDE.md`, the run's prompt, `prompts/README.md`.
2. The change: `git status`, `git diff` (uncommitted work) or `git diff main...HEAD` (committed on a branch). Read every changed file in full.
3. The `README.md` of each changed folder.

## Run

Run these yourself. Do not trust numbers from the build session.

1. `npm run visit -- --tag review` and `npm run verify` if it exists.
2. `npm run visit -- --tag review-s --width 1366 --height 768`, `--tag review-w --width 2560 --height 1080`, `--tag review-p --width 390 --height 844 --slot 2`.
3. For anything under `os/`: `node tools/check.mjs --path "os/index.html#<address>" --name review-os` for each new address.
4. Read every screenshot in `shots/` that starts with `review`.

## Check

Go through this list one line at a time. For each line write pass, fail, or not checked with the reason.

**The prompt**
- Every sentence under "What you build" and under "Hard rules" in the run's prompt. Quote the sentence, then say how you tested it.
- Nothing was built that the prompt says not to build.

**Contracts and rules (`CLAUDE.md`)**
- No project text in code: search the changed `.js` and `.html` files for words that also stand in `content/`.
- Only confirmed facts. Empty profile fields stay off the site. No usage numbers, revenue, email or phone.
- Sentence case, real words, no emoji.
- Outside hosts: the visit's `externalHosts` lists only `fonts.googleapis.com` and `fonts.gstatic.com`.
- No framework, no CDN, no build step for `os/` and `room/`.
- 60 fps at 1920x1080 in the wide shot. `arrival` under 0.1 px on all four edges.
- No sound that starts by itself.
- The site says it was built with an AI agent, and makes no "one prompt" claim.

**Behaviour**
- Keyboard: Tab reaches every new control. Escape closes one level at a time and leaves to the room last.
- Content with markup in it appears as text. Check by reading the code path from the content file to the DOM: `textContent` or `markdown()`, never `innerHTML`.
- With the camera in the room nothing on the desktop moves.
- The bottom right corner of the desktop is free.
- One project and six projects: read the layout code and say what happens.

**Look**
- As a harsh art director who compares with the best product interfaces on the web, name the three weakest things in the screenshots. Say which screenshot and where in it.

**Docs**
- A less capable model could add one more of what was built from the README alone. If not, say what is missing.

## Report

A table, worst first:

| Severity | Where (`file:line` or screenshot) | What is wrong | Evidence | Suggested fix |

Severity: **high** a visitor can hit it or a hard rule is broken, **medium** fix before launch, **low** fix when the file is open.

Then: the three weakest things to look at, what you did not check, and one line: "ready to commit" or "not ready", with the reason.
