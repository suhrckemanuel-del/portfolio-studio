# Run 4: finish the portfolio, then improve it with a critique loop

Use a workflow (multi-agent orchestration is approved for this run). Keep it under about 10 agents per round.

Goal: a finished portfolio Manuel can link from job applications this week. Audience: founders hiring a
founder's associate or GTM intern, then AI-strategy and venture roles. Impressive in 5 seconds, useful in 30.

Read first: `CLAUDE.md`, `room/README.md`, `prompts/02-desktop.md`, `prompts/03-content-and-plain.md`.

## Phase 1: build (sequential, you plus at most 2 builder agents on separate files)
1. Do `prompts/03-content-and-plain.md`: real projects and case studies in `content/`, `profile.json`, the CV PDF,
   and `plain/index.html`. Facts only from `C:\Users\User\Desktop\second-brain\career\evidence-ledger.yaml`
   (read-only) and `C:\Users\User\Desktop\outreach-kit\drafts\role-apps\_founders-associate\resume-spec.yaml`.
2. Do `prompts/02-desktop.md`: the desktop shell and the `cases`, `about` and `colophon` programs.
3. `npm run check`, read every screenshot, fix what you see.

## Phase 2: critique loop (up to 3 rounds)
Each round, run these critics in parallel. Each gets the plain page URL, the studio URL, screenshots at
1920x1080, 1366x768 and 390x844, and the content files. Each returns at most 5 findings, ranked, each with the
file, the exact problem and a concrete fix. No praise.
- **Founder in a hurry:** a seed-stage founder hiring a founder's associate, 30 seconds. What did they learn,
  would they reply, what made them stop?
- **Recruiter skim:** can they find role, dates, CV and contact in 10 seconds on a phone?
- **Truth and privacy:** every claim against the ledger; nothing confidential; no usage numbers, revenue, email
  or phone (site rule); employer and client work anonymised.
- **Writing:** reads like a person, not AI. No em dashes, no tidy moral lines, no hype words, no adjectives about
  Manuel, sentence case.
- **Design and craft:** hierarchy, type, spacing, the room's look, the flight into the screen, desktop at three
  sizes. Original, not a Windows or macOS copy, never a toy.
- **Performance and accessibility:** 60 fps in the room, first paint, keyboard (Tab, Escape), contrast, alt text,
  plain page under 100 KB without fonts.

Then a merge step: dedupe, drop findings that contradict `CLAUDE.md` or Manuel's rules, rank by impact on the
founder reader. Apply the top fixes (builders on separate files, never two on one file). Re-run `npm run check`.
Stop early when a round returns no finding above "minor".

## Phase 3: ship
- One final verify agent re-checks every claim against the ledger and opens every link.
- Commit on a branch, open a PR into main, do not merge.
- Ask Manuel before making the repo public or turning on GitHub Pages. Offer a claude.ai artifact of the plain
  page as the private alternative.
- Report: the URL(s), what each critic round changed, and anything left for Manuel to decide (photo, which
  projects to drop, the public/private choice).
