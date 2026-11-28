# Perjury

A jury that tries a pull request's description against what a clean machine shows.

## Language

**Owner**:
The person who owns the repository and alone may ask for a trial.
_Avoid_: User, operator

**Trial**:
One examination of a pull request's latest commit, started by one `/perjury` comment.
_Avoid_: Run, job, build

**Testimony**:
The pull request's description.
_Avoid_: Summary

**Claim**:
A single checkable statement taken from the testimony.
_Avoid_: Charge, assertion

**Check**:
One command a repository declares for judging its pull requests.
_Avoid_: Stage, job

**Cross-examination**:
Running the checks on a machine that is rewound afterwards.
_Avoid_: CI run

**Court**:
The party that holds the evidence and rules, kept out of reach of the code on trial.
_Avoid_: Server, auditor

**Defendant**:
The pull request on trial. The defendant Sprite is where its code runs.
_Avoid_: Target, worker

**Jury**:
The clerk, who splits the testimony into claims, and the jurors, who explain. Neither decides a verdict.
_Avoid_: Reviewer, bot

**Juror**:
The member of the jury that explains the checks of one area, such as frontend or backend.
_Avoid_: Agent, judge

## Verdicts

**Verdict**:
The court's finding on one claim.
_Avoid_: Score, grade

**Proven**:
The cross-examination supports the claim.

**Hearsay**:
Tests behind the claim do not run on a clean machine, so only the author's own run could back it.
_Avoid_: Mocked

**Unproven**:
No check covers the claim.

**False**:
The cross-examination contradicts the claim.
_Avoid_: Lie

## Outcomes

**Acquitted**:
Every check passes and no claim is False or Hearsay.
_Avoid_: Approved

**Adjourned**:
Something is Hearsay and nothing is False or failing; a person decides.
_Avoid_: Pending

**Sentenced**:
A claim is False or a check fails; the pull request should not be merged.
_Avoid_: Rejected
