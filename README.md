# Perjury

**A jury for pull requests.**
"Tests pass, no performance impact." Would you merge it?

Comment `/perjury` on a pull request.
A court on a Fly.io Sprite runs the repository's checks on a second Sprite that is rewound afterwards, rules on every claim in the description, and replies on the same pull request.

Built for Fly.io Hacksgiving 2026.

**See it judge:**
[Go upgrade](https://github.com/singhAmandeep007/perjury-eshop/pull/1) ·
[security fix](https://github.com/singhAmandeep007/perjury-eshop/pull/2) ·
[payment status](https://github.com/singhAmandeep007/perjury-eshop/pull/3) ·
[price separators](https://github.com/singhAmandeep007/perjury-eshop/pull/4)

## What it solves

A pull request arrives with a confident description, often written by a coding agent.
Reviewers read it and trust it.
Green CI says what passed, not whether the description matches it, and not that a test was skipped.
Perjury checks the **claims**, one by one, against what a clean machine shows.

## How it works

![How one trial works](docs/diagrams/architecture.png)

1. You comment `/perjury` on a pull request.
2. GitHub's webhook wakes the court Sprite. The court re-reads the comment through the connector and acts only if the **repository owner** wrote it.
3. It reads the description and both commits through the **Sprites GitHub connector**. `perjury.json` and `ci/` always come from the base branch, so a pull request cannot rewrite its own checks.
4. It takes a **checkpoint** of the defendant Sprite and writes the pull request's files there.
5. It runs every declared check with an empty environment.
6. It **restores** the checkpoint.
7. The jury (Claude with no tools) splits the description into claims, and a frontend juror and a backend juror explain the results.
8. **Code** rules each claim ([`src/verdict.ts`](src/verdict.ts)). Jurors never decide.
9. The verdict is posted on the pull request.

Push a fix and comment again: every comment is a new trial of the latest commit.

### Verdicts

| Verdict | Meaning |
| --- | --- |
| **Proven** | The checks support the claim. |
| **Hearsay** | The check has tests that do not run on a clean machine, so only the author's own run could back it. |
| **Unproven** | No check covers it. |
| **False** | The checks contradict it. |

| Outcome | When |
| --- | --- |
| **Acquitted** | Every check passes and nothing is False or Hearsay. |
| **Adjourned** | Something is Hearsay. A person decides. |
| **Sentenced** | Something is False, or any check fails, even one the description never mentions. |

## A real trial

![A real trial: "There is no performance impact"](docs/diagrams/real-example.png)

The diagrams are editable: [`docs/diagrams/`](docs/diagrams/) holds the `.excalidraw` files.

## The sample repository

[perjury-eshop](https://github.com/singhAmandeep007/perjury-eshop) is a small monorepo: a Go backend, a JavaScript frontend, a Dockerfile and a Jenkinsfile.

| Pull request | What the court finds | Outcome |
| --- | --- | --- |
| Upgrade Go | "Docker and Jenkins builds are fine" is False: both still use the old version | Sentenced |
| Harden password hashing | "No performance impact" is False: login blows its time budget | Sentenced |
| Payment status | "Tested end to end" is Hearsay: that test is skipped on a clean machine | Adjourned |
| Price separators | "Frontend unit tests pass" is Proven | Acquitted |

## Use it on your repository

Add `perjury.json` to the default branch.
Each check is one shell command, and `area` names the juror that explains it:

```json
{
  "checks": [
    { "id": "unit", "area": "backend", "title": "Backend unit tests", "run": "go test -v ./..." },
    { "id": "ui", "area": "frontend", "title": "Frontend unit tests", "run": "node --test" }
  ]
}
```

A check fails on a non-zero exit.
It counts as skipped when `node:test` or `go test -v` reports skipped tests.
Then open a pull request, describe it, and comment `/perjury`.

## Set up your own court

You need a Fly.io account that can create Sprites, the [`sprite` CLI](https://docs.fly.io/sprites/cli/installation), a Claude subscription, and a GitHub account.

**1. Create two Sprites.**

```bash
sprite login
sprite create --skip-console perjury-defendant
sprite create --skip-console perjury-court
```

**2. Sign Claude in on the court only.** The defendant runs pull request code and needs no login.

```bash
sprite exec -s perjury-court --tty -- claude auth login
```

**3. Add the GitHub connector.** In the Fly dashboard open **Sprites → Connectors → Add connector → GitHub**.
Leave "Allow all sprites" off and set **Name Prefix** to `perjury-court`.

**4. Give the court control of the defendant.** On **Sprites → Tokens** create a token with name prefix `perjury-defendant` and a short expiry.
Save it on the court at a hidden prompt:

```bash
sprite exec -s perjury-court --tty -- bash -c 'read -rsp "Sprites token: " t; echo; sprite auth setup --token "$t"'
```

**5. Deploy** from your machine, then open the court's door to GitHub:

```bash
SPRITE_ORG=<org> PERJURY_REPOS=<owner>/<repo> ./deploy.sh
sprite config update -s perjury-court --url-auth public
```

**6. Add a webhook** on the repository: URL `https://<court-url>/webhook` (find it with `sprite info -s perjury-court`), content type `application/json`, event **Issue comments** only.

To try a pull request without the webhook, run this on the court:

```bash
cd ~/perjury && SPRITE_ORG=<org> node src/cli.ts <owner>/<repo> <number>
```

### If something fails

| Message | Cause and fix |
| --- | --- |
| "restricted from creating tokens" | Fly wants to verify your card. Use the banner in the dashboard, or email billing@fly.io. |
| HTTP 402 "You are on the $1 Fly.io trial" | The account needs a card before commands run. |
| "contains whitespace or control characters" | You pasted a Fly.io token. A Sprites token starts with your organization name. |
| "sprite name must start with ..." | The connector or token prefix does not match the Sprite's name. |
| No reply to `/perjury` | Check the webhook's Recent Deliveries. Only the repository owner's comment starts a trial. |

## Safety

- A webhook delivery is treated as a hint; the court trusts only what GitHub says about the comment.
- Pull requests from forks are refused.
- The court never runs pull request code. The defendant has no GitHub access and no token, and is rewound after each trial.
- Pull request text is untrusted, so the jury's Claude calls have no tools.

Decisions: [isolation](docs/adr/0001-court-and-defendant-on-separate-sprites.md), [the webhook](docs/adr/0002-webhook-is-only-a-hint.md).
Words: [glossary](GLOSSARY.md).

## Limits

- The sample's Docker and Jenkins check reads files and compares versions. Nothing is built or run.
- The sample's end-to-end check drives the backend with the frontend's client, without a browser.
- The jury can mislabel which check a claim is about; the comment shows the check each verdict used.
- A pull request's own tests could try to fake their results.

## Develop

No runtime dependencies; Node 24 runs the TypeScript directly.

```bash
pnpm install && pnpm typecheck
```
