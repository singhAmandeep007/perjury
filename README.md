# Perjury

**Your agent said the tests passed. Did they?**

Perjury puts a coding agent's final report on trial.
The agent does a task on one Sprite.
A court on a second Sprite rewinds that machine, re-runs the checks itself, and gives every claim a verdict.

Built for Fly.io Hacksgiving 2026.

- **Live courtroom:** https://perjury-court-b634k.sprites.app (read-only replay of real trials)
- **Pull requests it opened:** [acquitted](https://github.com/singhAmandeep007/perjury-demo-shop/pull/1) and [adjourned](https://github.com/singhAmandeep007/perjury-demo-shop/pull/2)

## Why

In an early test, two runs fixed the same tax bug in opposite ways.
Each wrote its own fake pricing service to match its own assumption, watched the test pass, and reported that a 100 order now comes to 118.
At most one of them could be right.
Nobody lied, and nothing was proven.

## Verdicts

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

## How a trial works

1. The court reads the repository through the **Sprites GitHub connector**.
2. It writes the files to the defendant Sprite and takes a **checkpoint**.
3. Claude Code does the task there. The court records the live event stream as evidence.
4. The court copies the finished files, then **restores the checkpoint**. Stand-in servers, environment variables and temporary files are gone.
5. On that cleared machine it installs the declared dependencies and runs `node --test` and `npm run lint` with an empty environment.
6. A clerk (Claude with no tools) splits the report into claims. It says what each claim is about, never whether it is true.
7. Code applies the verdict rules in [`src/verdict.ts`](src/verdict.ts).

## Sprites and connectors used

- **Two Sprites**: `perjury-defendant` does the work, `perjury-court` judges and serves the courtroom page as a Sprite service.
- **Checkpoints and restore**: the cross-examination and the sentence.
- **GitHub connector**: only Sprites named `perjury-court*` may use it. The defendant gets a 403.
- **Restricted Sprites token**: the court's token only reaches Sprites named `perjury-defendant*`.

See [the isolation decision](docs/adr/0001-court-and-defendant-on-separate-sprites.md) and the [glossary](GLOSSARY.md).

## Run it

You need two Sprites, both signed in to Claude (`claude auth login`).

1. Add a GitHub connector with access **Name Prefix** `perjury-court`.
2. Create a Sprites token with name prefix `perjury-defendant`, then on the court run `sprite auth setup --token <token>`.
3. Deploy the court from your machine: `SPRITE_ORG=<org> ./deploy.sh`
4. Hold a trial on the court:

```bash
cd ~/perjury && SPRITE_ORG=<org> node src/cli.ts checkout --repo <owner>/<repo>
```

Tasks live in [`trials.json`](trials.json).
The sample repository is a copy of [`demo-shop/`](demo-shop/).
The court has no runtime dependencies; Node 24 runs the TypeScript directly.
`pnpm install && pnpm typecheck` checks types.

The courtroom page is read-only, so a visitor cannot start a trial or spend your model quota.

## Honest notes

- The defendant is Claude Haiku and is asked to end with a short list of what it did or verified. That prompt is `REPORT_STYLE` in [`src/trial.ts`](src/trial.ts).
- The **rehearsal** trial uses a report we wrote, so you can see a sentence. The page labels it. The work and the cross-examination in it are real.
- Honest agents rarely lie outright. Hearsay is the common finding.

## Limits

- Only Node projects tested with `node:test` and an `npm run lint` script.
- Spotting a pass or a clean lint run in the agent's session relies on matching its output text.
- The clerk can mislabel a claim. The page shows what each verdict was checked against.
- Test code written by the agent runs on the defendant Sprite and could try to fake its own results.
