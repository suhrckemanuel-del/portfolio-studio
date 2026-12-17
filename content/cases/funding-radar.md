## Problem

Knowing who just raised money helps with venture work and with finding startups to join. The news is spread over several sites, written as headlines, and gone within a day.

## Approach

A small command-line tool in Go. It pulls funding announcements from the public feeds of EU-Startups, Silicon Canals and Sifted. From each headline it reads the company, amount, stage, country, sector and any investors named after "led by" or "backed by". Everything goes into a local SQLite database with full-text search. It shows trends by sector and country.

## Result

A scheduled task syncs the feeds and writes a dated digest: Dutch AI companies first, then other Dutch rounds, European AI rounds and large rounds, each with its source link.

## Next

Read the full article where a headline is too thin to parse.
