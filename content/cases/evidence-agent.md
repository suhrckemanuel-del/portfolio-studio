## Problem

On a depositary team at a fund administrator, much of the work is checking that the right evidence exists for each asset. The documents sit in long threads of correspondence, and the checklists, training notes and earlier review guidance sit somewhere else. Finding the right passage takes time, and every answer has to be checkable by a reviewer.

## Approach

During my internship I built an internal retrieval agent with a knowledge base around it.

- It searches approved correspondence for the evidence a check requires.
- It brings the team's checklists, training material and earlier review guidance into one place.
- Every answer carries its source, so the reviewer can open the passage and judge it.
- A person approves. The agent does not decide anything on its own.

## Result

The agent was deployed inside the team. It saved time finding information, for me and for colleagues, with the sources there for human checking.

Nothing from the real system can be shown here, so any demo of it uses invented documents.

## Next

Make "no evidence found" a first-class answer. An agent that says when the documents do not support an answer is worth more to a reviewer than one that always answers.
