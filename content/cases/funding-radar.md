## Problem

Who just raised money is one of the best signals for venture work and for finding a job at a startup. The news is spread over several sites, written as headlines, and gone from the front page within a day. Reading all of it every morning by hand does not happen.

## Approach

A small command-line tool in Go.

- **Three free sources.** It pulls funding announcements from the feeds of EU-Startups, Silicon Canals and Sifted.
- **Headlines into data.** From each headline it reads the company, the amount in euros, the stage, the country and city, the sector and the investors named after "led by" or "backed by".
- **One searchable store.** Everything goes into one local SQLite database with full-text search, so a question like "Dutch AI companies that raised a Series A in the last 90 days" is one command.
- **Analysis on top.** It shows what is trending by sector or country, every round that mentions a given investor, and recently funded companies whose announcement names a technology.
- **A morning digest.** A scheduled task syncs the feeds and writes a short digest: my watch list first (Dutch AI), then all Dutch rounds and the large rounds across Europe, each with its source link.

Where a headline cannot be read with confidence, the digest says "unparsed" and still links the source, instead of guessing a company name.

## Result

It has run on most mornings since May 2026, on its own schedule, and left a dated digest each time.

## Next

Add the full article text where the headline alone is too thin, so that fewer rounds end up as "unparsed".
