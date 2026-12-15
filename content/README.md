# content/

All words and facts on the site. The room, the desktop and the plain page read these files; no project text lives in code.

- `projects.json`: the six projects shown (solar-bond, client-outreach, contractor-search, evidence-agent, bdr-pipeline, funding-radar), chosen by the owner. Trust Layer, second brain and debt model are off the site on purpose. `object.slot` places a project on shelf 1 to 6, `object.shape` picks its shelf shape. `placeholder` must stay `false` for anything shown.
- `profile.json`: name, headline, about, experience, education, links. An empty field stays off the site.
- `cases/<id>.md`: one case study per project, sections Problem, Approach, Result, Next.
- `colophon.md`: how the site was made. It must keep saying the site was built with an AI agent.
- `cv/`: the CV PDF. It is git-ignored and not linked, because it carries an email address and phone number. Add a `cv` field to `profile.json` only once a web-safe CV (no email, no phone) exists.

Facts come only from the owner's evidence ledger (`second-brain/career/evidence-ledger.yaml`, outside this repo, read-only) and the CV spec (`outreach-kit/drafts/role-apps/_founders-associate/resume-spec.yaml`). Where they disagree the ledger wins, with one exception the owner confirmed on 15 Dec 2026: the property-tech role uses the CV title, "Founder's associate intern, Sep 2026". Funding radar has no ledger entry yet: it is checked against its own README and daily digests.

Hard limits, from the ledger's notes:

- No usage numbers, send counts, call counts, revenue, time saved or user counts on the site, even where the CV uses them.
- Employer and client stay anonymised ("a fund administrator in Luxembourg", "a property-tech startup in Hamburg"). The one named organisation is 180 Degrees Consulting Delft & Rotterdam, the owner's own.
- The contractor tool shortlists only: never say it contacts, drafts or sends. The evidence agent: no vendor names, no accuracy or adoption claims.
- The solar bond case is fictional; its numbers carry "in the model".

After any change here run `npm run build:plain`.
