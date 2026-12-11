## Problem

Founder-led sales often breaks in the middle. The research behind an email is thin, the personal touch is hard to check, drafts drift into generic AI copy, and the founder still has to approve everything that speaks for the company.

## Approach

A workflow of five steps, built with LangGraph and run in a Streamlit app: research, strategy, writing, critique and a sync to the CRM.

- **Evidence cards.** Each finding is marked as observed, derived or inferred, so a guess never reads like a fact.
- **A readiness score.** Fit, pain and timing roll up into one score from 0 to 100, with every part visible.
- **A quality gate.** Before anything is called ready, a critic returns one of four verdicts: approved, needs edit, needs more research, or do not send yet.
- **A report.** The account, the evidence, the score and the draft sequence in one document a founder can read and sign off.

There is no automatic sending. A person approves every message.

## Result

- Tested on three synthetic accounts. All three runs completed and produced a report.
- The gate recorded unsupported claims and returned "approved" or "needs edit" instead of treating every draft as ready to send.
- The code is public.

## Next

The same evidence-first rules now run in a live system: the client outreach system on this site.
