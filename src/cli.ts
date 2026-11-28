/**
 * Holds one trial, saves its record and, if the court allows it, proposes the work as a pull request.
 *
 * @example SPRITE_ORG=my-org node src/cli.ts checkout --repo me/demo-shop   (on the court Sprite)
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";

import { openPullRequest, readRepo } from "./github.ts";
import { verdictTable } from "./report.ts";
import { sprite } from "./sprite.ts";
import { holdTrial } from "./trial.ts";
import { changedFiles, readFolder } from "./workspace.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    repo: { type: "string" },
    model: { type: "string", default: "haiku" },
    defendant: { type: "string", default: "perjury-defendant" },
    "court-sprite": { type: "string" },
  },
});

const trials: Record<string, { task: string; plantedTestimony?: string }> = JSON.parse(await readFile("trials.json", "utf8"));
const name = positionals[0];
if (!name || !trials[name]) {
  console.error(`Usage: node src/cli.ts <${Object.keys(trials).join("|")}> [--repo owner/name]`);
  process.exit(1);
}
const { task, plantedTestimony } = trials[name];
const id = `${name}-${Date.now().toString(36)}`;

await mkdir("data/trials", { recursive: true });
/** The UI polls this file to show a trial in progress. */
async function onStep(step: string): Promise<void> {
  console.log(`> ${step}`);
  await writeFile("data/live.json", JSON.stringify({ id, task, step }));
}

try {
  const source = values.repo ? await readRepo(values.repo) : null;
  const baseline = source?.files ?? (await readFolder("demo-shop"));
  const { record, work } = await holdTrial({
    id,
    task,
    model: values.model,
    baseline,
    plantedTestimony,
    defendant: sprite(values.defendant),
    court: values["court-sprite"] ? sprite(values["court-sprite"]) : undefined,
    onStep: (step) => void onStep(step),
  });
  record.repo = values.repo ?? null;

  const changed = changedFiles(baseline, work);
  if (source && values.repo && record.outcome !== "sentenced" && changed.length > 0) {
    await onStep("Opening the pull request");
    const adjourned = record.outcome === "adjourned";
    record.pullRequest = await openPullRequest({
      repo: values.repo,
      baseSha: source.sha,
      baseBranch: source.branch,
      head: `court/${id}`,
      title: `${adjourned ? "[Adjourned] " : ""}${task.split(":")[0].split(".")[0]}`,
      body: verdictTable(record),
      draft: adjourned,
      work,
      changed,
    });
  }

  await writeFile(`data/trials/${id}.json`, JSON.stringify(record, null, 2));
  console.log(`\nOutcome: ${record.outcome.toUpperCase()}`);
  for (const r of record.rulings) console.log(`${r.verdict.padEnd(9)} ${r.text}\n          ${r.reason}`);
  if (record.pullRequest) console.log(`\nPull request: ${record.pullRequest}`);
} finally {
  await rm("data/live.json", { force: true });
}
