## Problem

A student consultancy lives on finding good clients, and finding them was slow, manual work. Generic AI-written emails were not the answer: one wrong claim about an organisation, or one email too many, costs the branch its name.

## Approach

I built the system as Head of AI at 180 Degrees Consulting Delft & Rotterdam, and I use it myself.

- **Research.** It reads each organisation's own pages for published addresses and what the team actually does.
- **Drafting.** It writes a tailored email in which every claim has to point to a source.
- **Checking.** A second agent checks each draft against an evidence ledger, and a plain script then checks the rules: one ask, no banned phrases, no links but the booking page.
- **Sending.** A separate script that uses no model is the only thing that sends. It keeps daily caps and send windows, honours a suppression list and pauses itself when something looks wrong.
- **Follow-up.** Replies are synced and follow-ups are written and queued by the same rules.

The AI drafts. It cannot send, and it cannot claim anything it cannot prove.

## Result

- Live since 24 November 2026, running the branch's client outreach.
- I spent several hours with the members who handle client acquisition, walking them through how the tools work, scripts included, until they could run it themselves.
- The code is public.

## Next

Measure replies by type of organisation and by version of the email, and let those numbers decide what the system writes next.
