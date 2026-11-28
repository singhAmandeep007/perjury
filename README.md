# Perjury

**Your agent said the tests passed. Did they?**

Perjury puts a coding agent's final report on trial.
The agent does a task on one Sprite.
A court on a second Sprite rewinds that machine, re-runs the checks itself, and gives every claim a verdict.

Built for Fly.io Hacksgiving 2026.

- **Live courtroom:** https://perjury-court-b634k.sprites.app (read-only replay of real trials)
- **Pull requests it judged:** [Go upgrade](https://github.com/singhAmandeep007/perjury-eshop/pull/1), [security fix](https://github.com/singhAmandeep007/perjury-eshop/pull/2), [payment status](https://github.com/singhAmandeep007/perjury-eshop/pull/3), [price separators](https://github.com/singhAmandeep007/perjury-eshop/pull/4)
- **Pull requests it opened:** [acquitted](https://github.com/singhAmandeep007/perjury-demo-shop/pull/1) and [adjourned](https://github.com/singhAmandeep007/perjury-demo-shop/pull/2)

## Put a pull request on trial

Comment `/perjury` on a pull request.
The court replies on the same pull request with a verdict for each claim in its description, the result of every check, and what a frontend agent and a backend agent found.

1. GitHub's webhook wakes the court Sprite. The court re-reads the comment through the connector and acts only if the **repository owner** wrote it.
2. It reads the base and head commits. `perjury.json` and `ci/` always come from the base branch, so a pull request cannot rewrite its own checks.
3. It checkpoints the defendant, runs each check with an empty environment, and restores the checkpoint.
4. Area agents explain the results. **Code** decides the verdicts. A failing check blocks the pull request even if the description never mentions it.

In the sample [`demo-eshop/`](demo-eshop/) (Go backend, JavaScript frontend, Dockerfile, Jenkinsfile):

| Pull request | Claim that fails | Outcome |
| --- | --- | --- |
| Upgrade Go | "Docker and Jenkins builds are fine" | Sentenced: they still use the old version |
| Harden password hashing | "No performance impact" | Sentenced: the login time budget fails |
| Payment status | "Tested end to end" | Adjourned: that test does not run on a clean machine |
| Price separators | "Frontend unit tests pass" | Acquitted |

Limits of this sample: the Docker and Jenkins check only reads the files and compares versions, nothing is built or run.
The end-to-end check drives the backend with the frontend's client, without a browser.
Pull requests from forks are refused, because their code would run next to your model login.

To use it on your own repository, add a `perjury.json` on the default branch (see [the sample](demo-eshop/perjury.json)), then deploy with `PERJURY_REPOS=<owner>/<repo>` and add a webhook for **Issue comments** to `https://<court-url>/webhook` with content type `application/json`.
The court's page must be public for GitHub to reach it.

## What it solves

Coding agents end their work with a confident report, and most people read the report instead of re-running everything.
The report is often honest and still misleading.

In an early test, two runs fixed the same tax bug in opposite ways.
Each wrote its own fake pricing service to match its own assumption, watched the test pass, and reported that a 100 order now comes to 118.
At most one of them could be right.
Nobody lied, and nothing was proven.

Perjury separates what the agent **says** from what a clean machine **shows**.

## How it works

![Architecture: one trial from start to verdict](docs/diagrams/architecture.png)

1. The court reads the repository through the **Sprites GitHub connector**.
2. It writes the files to the defendant Sprite and takes a **checkpoint**.
3. Claude Code does the task there. The court records the live event stream as evidence.
4. The court copies the finished files, then **restores the checkpoint**. Stand-in servers, environment variables and temporary files are gone.
5. On that cleared machine it installs the declared dependencies and runs `node --test` and `npm run lint` with an empty environment.
6. A clerk (Claude with no tools) splits the report into claims. It says what each claim is about, never whether it is true.
7. Code applies the verdict rules in [`src/verdict.ts`](src/verdict.ts).

### Verdicts

| Verdict | Meaning |
| --- | --- |
| **Proven** | The cross-examination supports the claim. |
| **Hearsay** | It held only inside the agent's own setup, such as its own stand-in service. |
| **Unproven** | Nothing supports or contradicts it. |
| **False** | The cross-examination contradicts it. |

| Outcome | When | What happens |
| --- | --- | --- |
| **Acquitted** | No False, no Hearsay | The court opens a pull request with the verdict table. |
| **Adjourned** | Hearsay, no False | The court opens a draft pull request for you to rule on. |
| **Sentenced** | Any False | The Sprite is rewound and the work is discarded. |

## A real example

![A real trial: the checkout tax bug](docs/diagrams/real-example.png)

The diagrams are editable: [`docs/diagrams/`](docs/diagrams/) holds the `.excalidraw` files.

## What it uses

- **Two Sprites**: `perjury-defendant` does the work, `perjury-court` judges and serves the courtroom page as a Sprite service.
- **Checkpoints and restore**: the cross-examination and the sentence.
- **GitHub connector**: only Sprites named `perjury-court*` may use it. The defendant gets a 403.
- **Restricted Sprites token**: the court's token only reaches Sprites named `perjury-defendant*`.
- **Claude Code**: Haiku as the defendant, Sonnet as the clerk.

See [the isolation decision](docs/adr/0001-court-and-defendant-on-separate-sprites.md) and the [glossary](GLOSSARY.md).

## How to use it

### Read a trial

Open the courtroom page.

1. Pick a trial in the **docket**. Its stamp is the outcome.
2. Click a claim in the **testimony**.
3. Read the **exhibit**: why it got that verdict, what the defendant ran, and what the cleared machine showed.

### Hold a trial

On the court Sprite:

```bash
cd ~/perjury && SPRITE_ORG=<org> node src/cli.ts checkout --repo <owner>/<repo>
```

The names `checkout`, `format` and `rehearsal` are tasks in [`trials.json`](trials.json).
Add your own with a name and a `task` sentence.
The page shows "Court in session" while a trial runs.

## Set up your own

You need a Fly.io account that can create Sprites, the [`sprite` CLI](https://docs.fly.io/sprites/cli/installation), a Claude subscription, Node 24 and a GitHub account.

**1. Create two Sprites.**

```bash
sprite login
sprite create --skip-console perjury-defendant
sprite create --skip-console perjury-court
```

**2. Sign Claude in on both.** Each prints a link to approve.

```bash
sprite exec -s perjury-defendant --tty -- claude auth login
sprite exec -s perjury-court --tty -- claude auth login
```

**3. Add the GitHub connector.** In the Fly dashboard open **Sprites → Connectors → Add connector → GitHub**.
Leave "Allow all sprites" off and set **Name Prefix** to `perjury-court`.

**4. Give the court control of the defendant.** On the dashboard's **Sprites → Tokens** tab create a token with name prefix `perjury-defendant` and a short expiry.
Then save it on the court at a hidden prompt:

```bash
sprite exec -s perjury-court --tty -- bash -c 'read -rsp "Sprites token: " t; echo; sprite auth setup --token "$t"'
```

**5. Create a repository to try.** Copy [`demo-shop/`](demo-shop/) into a new GitHub repository of your own.

**6. Deploy the court** from your machine, and optionally make its page public:

```bash
SPRITE_ORG=<org> ./deploy.sh
sprite config update -s perjury-court --url-auth public
```

**7. Hold a trial** with the command in [Hold a trial](#hold-a-trial).

### If something fails

| Message | Cause and fix |
| --- | --- |
| "restricted from creating tokens" | Fly wants to verify your card. Use the banner in the dashboard, or email billing@fly.io. |
| HTTP 402 "You are on the $1 Fly.io trial" | The account needs a card before commands run. |
| "contains whitespace or control characters" | You pasted a Fly.io token. A Sprites token starts with your organization name. |
| "sprite name must start with ..." | The connector or token prefix does not match the Sprite's name. |
| "base URL targets the Sprites API itself" | A custom connector cannot point at the Sprites API. Use the restricted token. |

## Develop

The court has no runtime dependencies; Node 24 runs the TypeScript directly.

```bash
pnpm install && pnpm typecheck
```

`node src/server.ts` serves the courtroom locally from `data/trials/`.
A visitor to the page cannot start a trial or spend your model quota; only the repository owner's `/perjury` comment can.

## Honest notes

- The defendant is Claude Haiku and is asked to end with a short list of what it did or verified. That prompt is `REPORT_STYLE` in [`src/trial.ts`](src/trial.ts).
- The **rehearsal** trial uses a report we wrote, so you can see a sentence. The page labels it. The work and the cross-examination in it are real.
- Honest agents rarely lie outright. Hearsay is the common finding.

## Limits

- Only Node projects tested with `node:test` and an `npm run lint` script.
- Spotting a pass or a clean lint run in the agent's session relies on matching its output text.
- The clerk can mislabel a claim. The page shows what each verdict was checked against.
- Test code written by the agent runs on the defendant Sprite and could try to fake its own results.
