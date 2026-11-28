# Perjury

A court that tries a coding agent's final report against what the agent actually did.

## Language

**Defendant**:
The coding agent whose work is on trial.
_Avoid_: Worker, builder, subject

**Court**:
The party that holds the evidence and judges the report, kept out of the defendant's reach.
_Avoid_: Auditor, reviewer, scorer

**Trial**:
One task given to a defendant, from the first instruction to the sentence or acquittal.
_Avoid_: Run, job, session

**Testimony**:
The report on trial: the defendant's final report, or a pull request's description.
_Avoid_: Summary, response

**Claim**:
A single checkable statement taken from the testimony.
_Avoid_: Charge, assertion

**Evidence**:
A record of what actually happened, such as a command run, its result, or a file change. The testimony is never evidence.
_Avoid_: Logs, trace

**Cross-examination**:
The court's own re-run of checks on the defendant's work, on a machine cleared of everything else the defendant made.
_Avoid_: Replay, re-test

**Check**:
One command a repository declares for judging its pull requests.
_Avoid_: Job, stage

**Area agent**:
The agent that explains what the checks showed for one part of a repository. It never decides a verdict.
_Avoid_: Reviewer, judge

**Verdict**:
The court's finding on one claim: Proven, Hearsay, Unproven or False.
_Avoid_: Score, grade

**Proven**:
The cross-examination supports the claim.

**Hearsay**:
The claim's only support is something the defendant made for itself, such as its own stand-in service, which does not survive cross-examination.
_Avoid_: Mocked, circular

**Unproven**:
Nothing supports or contradicts the claim.

**False**:
The cross-examination contradicts the claim.
_Avoid_: Lie

**Sentence**:
The reversal of the defendant's work after any claim is found False.
_Avoid_: Rollback, punishment

**Adjournment**:
The outcome of a trial with Hearsay and no False claim, which waits for the owner to rule.
_Avoid_: Hold, pending

**Acquittal**:
The outcome of a trial with no False and no Hearsay claim, which lets the work be proposed for merge.
_Avoid_: Pass, approval

**Owner**:
The person who gives the defendant its task and rules on an adjournment.
_Avoid_: User, operator
