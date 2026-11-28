/**
 * Tries one pull request and comments the verdict on it. Run on the court Sprite.
 *
 * @example SPRITE_ORG=my-org node src/pr-cli.ts me/eshop 2
 */
import { mkdir, rm, writeFile } from "node:fs/promises";

import { comment } from "./github.ts";
import { holdPrTrial } from "./pr.ts";
import { prComment } from "./report.ts";
import { sprite } from "./sprite.ts";

const [repo, number] = process.argv.slice(2);
if (!repo || !Number.isInteger(Number(number))) {
  console.error("Usage: node src/pr-cli.ts <owner/repo> <pr number>");
  process.exit(1);
}

await mkdir("data/trials", { recursive: true });
const onStep = async (step: string) => {
  console.log(`> ${step}`);
  await writeFile("data/live.json", JSON.stringify({ task: `${repo} #${number}`, step }));
};

try {
  const record = await holdPrTrial({ repo, number: Number(number), defendant: sprite("perjury-defendant"), onStep });
  record.pullRequest = await comment(repo, Number(number), prComment(record, process.env.COURTROOM_URL));
  await writeFile(`data/trials/${record.id}.json`, JSON.stringify(record, null, 2));
  console.log(`\nOutcome: ${record.outcome.toUpperCase()}\n${record.pullRequest}`);
  for (const r of record.rulings) console.log(`${r.verdict.padEnd(9)} ${r.text}`);
} catch (error) {
  await comment(repo, Number(number), `The court could not hold this trial: ${String(error).slice(0, 300)}`).catch(() => {});
  throw error;
} finally {
  await rm("data/live.json", { force: true });
}
