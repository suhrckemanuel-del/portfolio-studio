## Problem

The STOKR challenge asked how a small renewable-energy project could raise money through tokenisation. I chose it because I had almost no experience with tokenised finance and wanted a problem in a field that was new to me.

The case is fictional: the company, the two roofs and the contracts are invented. It is a case study, not a real issuance.

## Approach

- Designed a €2M tokenised bond to fund rooftop panels on two businesses: 15 years, 6.5% a year, sold in €500 tokens.
- Built the model in Excel and stress-tested it in Python with a Monte Carlo simulation of 20,000 possible futures.
- Wrote a checker that tests each claim on the factsheet against the model, so no number in the pitch could drift from the numbers underneath it.
- Spent as much time on making it clear as on the model. I rewatched the demo video many times and showed it to people outside finance to check that they could follow it.

## Result

- In the model, about 98 of every 100 simulated futures paid investors every payment on time, if the state tender is won.
- The honest finding went against the brief: for a single project, borrowing this way costs about 9.9% a year all-in, while a bank loan would cost 5.1 to 7.0%. Tokenisation pays off only at scale.
- The entry won the STOKR challenge at the LHoFT Best Case Study Competition 2026 in Luxembourg.

## Next

The same model would show at what number of projects a shared tokenised programme starts to beat the bank loan. That break-even is the question a real issuer would ask first.
