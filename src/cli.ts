/**
 * Tries one pull request and comments the verdict on it. Runs on the court Sprite.
 *
 * @example SPRITE_ORG=my-org node src/cli.ts me/eshop 2
 */
import { comment } from "./github.ts";
import { holdTrial } from "./jury.ts";
import { verdictComment } from "./report.ts";
import { sprite } from "./sprite.ts";

const [repo, number] = process.argv.slice(2);
if (!repo || !Number.isInteger(Number(number))) {
  console.error("Usage: node src/cli.ts <owner/repo> <pull request number>");
  process.exit(1);
}

try {
  const defendant = sprite(process.env.DEFENDANT_SPRITE ?? "perjury-defendant");
  const trial = await holdTrial(repo, Number(number), defendant, (step) => console.log(`> ${step}`));
  const url = await comment(repo, Number(number), verdictComment(trial));
  console.log(`\nOutcome: ${trial.outcome.toUpperCase()}\n${url}`);
} catch (error) {
  await comment(repo, Number(number), `The court could not hold this trial: ${String(error).slice(0, 300)}`).catch(() => {});
  throw error;
}
