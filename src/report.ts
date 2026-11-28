import type { Outcome, Trial } from "./types.ts";

const MARK = { pass: "✅ pass", fail: "❌ fail", skip: "⚠️ skipped tests" } as const;

const HEADLINE: Record<Outcome, string> = {
  acquitted: "## ✅ Acquitted\nEvery check passes and no claim was contradicted.",
  adjourned: "## ⚠️ Adjourned\nSome claims rest only on the author's own run. A person should decide.",
  sentenced: "## ❌ Sentenced: do not merge\nA claim is false or a check fails.",
};

/** Table cells cannot hold pipes or newlines. */
const cell = (text: string) => text.replace(/\s+/g, " ").replaceAll("|", "\\|");

/**
 * The verdict as a pull request comment.
 *
 * @example await comment(repo, 2, verdictComment(trial));
 */
export function verdictComment(trial: Trial): string {
  const claims = trial.rulings.map((r) => `| **${r.verdict.toUpperCase()}** | ${cell(r.text)} | ${cell(r.reason)} |`);
  const checks = trial.results.map((r) => `| ${MARK[r.status]} | ${cell(r.title)} |`);
  const jurors = trial.findings.flatMap((f) => [`**${f.area} juror:** ${f.text.replace(/\s+/g, " ")}`, ""]);
  const logs = trial.results
    .filter((r) => r.status !== "pass")
    .map((r) => `<details><summary>Output: ${r.id}</summary>\n\n\`\`\`text\n${r.output.slice(-1500).replaceAll("```", "'''")}\n\`\`\`\n</details>`);
  return [
    HEADLINE[trial.outcome],
    `Tried commit \`${trial.commit}\`.`,
    "", "### Claims in the description", "| Verdict | Claim | Why |", "| --- | --- | --- |", ...claims,
    "", "### Checks on a clean machine", "| Result | Check |", "| --- | --- |", ...checks,
    "", "### What the jurors found", ...jurors,
    ...logs,
    "",
    "_Perjury, from a court on Fly.io Sprites. Jurors explain; code decides. Comment `/perjury` to try this pull request again._",
  ].join("\n");
}
