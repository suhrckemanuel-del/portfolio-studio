# Run 3: real content and the plain page

Goal: a portfolio link Manuel can paste into application forms this week (LearnWise, Mirantus, Mercanis, Klarent).
Read `CLAUDE.md` first. Run 1 (room) is done. Run 2 (desktop, `prompts/02-desktop.md`) is not; this run does not
need it, and it must not break it. All words go in `content/`; nothing is written into scene or app code.

## 1. Replace the placeholder content (contract 1)

Facts come only from the evidence ledger at `C:\Users\User\Desktop\second-brain\career\evidence-ledger.yaml`
(read-only) and the CV spec `C:\Users\User\Desktop\outreach-kit\drafts\role-apps\_founders-associate\resume-spec.yaml`.
Site rule from `CLAUDE.md` wins where it is stricter: no usage numbers, revenue, email or phone; employer and client
work anonymised and shown on synthetic data only.

Projects, six at most (one per shelf slot), in this order:
1. `outreach` 180DC client outreach system (DC-OUTREACH-001): researches each organisation from its own pages,
   drafts, a second agent checks every claim, sends with guards.
2. `evidence-agent` Retrieval agent at a fund administrator (EXP-AZTEC-003/005), anonymised: approved
   correspondence only, a source on every answer, a person signs off. Keep the existing id and slot.
3. `pipeline` Contractor search pipeline for a property-tech startup (IMMO-AUTOMATION-001, IMMO-PIPELINE-001):
   damage report to trade and location to local contractors to drafted request. Keep id and slot.
4. `bdr-pipeline` BDR Pipeline (BDR-PIPELINE-001 to 004): public repo, link it if public.
5. `trust-layer` Trust Layer audit engine (TRUST-AUDIT-001/003): deterministic Python, caught a false positive.
6. `second-brain` keep, real summary from the vault's own description. Drop `debt-model` unless Manuel says keep.

Each entry: real one-sentence summary, role, year, stack, tags, `placeholder: false`. Each `content/cases/<id>.md`
has Problem, Approach, Result, Next, 80 to 150 words, plain sentences, no em dashes, no adjectives about Manuel.
`profile.json`: headline "Head of AI at 180 Degrees Consulting. Founder's Associate Intern at ONE IMMO.",
a three-sentence `about` built from the CV, `cv` pointing to a PDF copied into the repo
(`Desktop/Apply/cvs/Manuel-Suhrcke-CV-Founders-Associate.pdf`), links: LinkedIn and GitHub from the CV header.
Ask Manuel before adding anything not in the ledger.

## 2. Build `plain/index.html`

The fast page for phones and for readers that are models. One HTML file, no framework, reads the two JSON files
(fetch, with the content also inlined at build time by a small `tools/build-plain.mjs` so it works from file://).
Look: the plain-sample look (white, one typeface, hairline rules, no cards, no shading). Name and headline, the
`about` text, a link "Open the studio" to `../index.html`, then one row per project (title, type, year, summary,
"Read the case" opening the case text on the same page), then CV and links. Under 100 KB without fonts.

## 3. Check and ship

- `npm run check` and read every screenshot, plus a 390x844 screenshot of the plain page.
- A second agent reads the content against the ledger: every claim supported, nothing confidential, no numbers.
- Publish: ask Manuel whether to use GitHub Pages on `suhrckemanuel-del/portfolio-studio` (public repo) or a
  claude.ai artifact of the plain page. Do not make the repo public without his yes.
- Commit on a branch, open a PR, do not merge.
