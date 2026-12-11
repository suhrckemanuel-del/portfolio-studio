## Problem

A Hamburg property-technology startup receives damage reports from tenants and owners by email, in German. For each one, a case worker has to work out which trade is needed and where, then find a local firm that can do the job. I lead a team of five students who build this with the client, reporting to its Commercial Director and CEO.

## Approach

**Test the brief before building it.** We read a small set of real, anonymised reports as a test set. The agreed happy-path design failed on more than a third of them, in seven different ways: addresses lost in forwarded emails, and one noun that could mean three different trades. So I recommended building a labelled answer key, a schema and an evaluation harness before the first working search, so that every part of the team would be measured against the same scoreboard.

**Check where the data may come from.** Before writing code, we tested eleven ways to source contractor data against the documents that govern them: written replies from the chamber of crafts, the map provider's EEA terms clause by clause, and data-protection guidance. Ten were closed by a specific document. One licensed component remained for finding firms, and that decided the design of the product.

**Build the smallest useful tool.** It reads a report and proposes the trade and the property location, with the line in the report that each proposal comes from. Where a field is missing, it stays empty instead of being guessed. The case worker runs the contractor search and shortlists firms. The tool does not contact contractors or ask for quotes.

## Result

- Built, reviewed and demonstrated to the client. All four planned build steps were approved, the last one with no findings.
- The whole stack costs under €20 a month at pilot volume.
- The team closed out the pipeline and moved on to a research project for the same client.

## Next

Replace the rule-based suggestion step with a model behind the same interface, and measure it against the answer key before it replaces anything.
