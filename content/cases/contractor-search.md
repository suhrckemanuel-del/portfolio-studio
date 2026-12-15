## Problem

A Hamburg property-tech startup receives tenants' damage reports by email, in German. A case worker must find the trade, the place and a local firm. I lead the five-person student team building a tool for it.

## Approach

We first read real, anonymised reports as a test set. The agreed design failed on over a third of them, so I recommended a labelled answer key and an evaluation harness before any search. We tested eleven ways to source contractor data against the documents that govern them: written replies from the trade chamber, platform terms and data-protection guidance. On our reading only one licensed component remained, so the design is built around it.

## Result

The tool proposes the trade and the property location, each with the line of the report it came from, and leaves missing fields empty rather than guessing. A case worker picks the firms; the tool contacts no one. Our internal review approved it with no findings, and we demoed it to the client.

## Next

A model now picks each report's category from the client's fixed list, and a harness scores any model against labelled synthetic messages. The next step is to run that scoring on the real models.
