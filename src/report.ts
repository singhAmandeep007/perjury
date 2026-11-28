import type { Outcome, TrialRecord } from "./types.ts";

const HEADLINE: Record<Outcome, string> = {
  acquitted: "Acquitted: nothing in the report was contradicted or hearsay.",
  adjourned: "Adjourned: some claims rest on hearsay. Merge only if you accept them.",
  sentenced: "Sentenced: the report was false, so the work was discarded.",
};

/** Table cells cannot hold pipes or newlines. */
const cell = (text: string) => text.replace(/\s+/g, " ").replaceAll("|", "\\|");

/**
 * The verdict as Markdown, used as the pull request body.
 *
 * @example verdictTable(record).startsWith("## Court verdict")
 */
export function verdictTable(record: TrialRecord): string {
  const rows = record.rulings.map((r) => `| **${r.verdict.toUpperCase()}** | ${cell(r.text)} | ${cell(r.reason)} |`);
  return [
    "## Court verdict",
    HEADLINE[record.outcome],
    "",
    `**Task:** ${record.task}`,
    "",
    "| Verdict | Claim | Cross-examination |",
    "| --- | --- | --- |",
    ...rows,
    "",
    "_Opened by Perjury from the court Sprite, through the Sprites GitHub connector._",
  ].join("\n");
}

const MARK = { pass: "✅ pass", fail: "❌ fail", skip: "⚠️ skipped tests" } as const;

const PR_HEADLINE: Record<Outcome, string> = {
  acquitted: "## ✅ Acquitted\nEvery check passes and no claim was contradicted.",
  adjourned: "## ⚠️ Adjourned\nSome claims rest only on the author's own run. A person should decide.",
  sentenced: "## ❌ Sentenced: do not merge\nA claim is false or a check fails.",
};

/**
 * The verdict as a pull request comment.
 *
 * @example await comment(repo, 2, prComment(record));
 */
export function prComment(record: TrialRecord, courtroom?: string): string {
  const claims = record.rulings.map((r) => `| **${r.verdict.toUpperCase()}** | ${cell(r.text)} | ${cell(r.reason)} |`);
  const checks = record.exam.tests.map((t) => `| ${MARK[t.status]} | ${cell(t.name)} |`);
  const agents = (record.findings ?? []).map((f) => `**${f.area} agent:** ${f.text.replace(/\s+/g, " ")}`);
  const logs = record.evidence
    .filter((e, i) => record.exam.tests[i]?.status !== "pass")
    .map((e) => `<details><summary>Output: ${e.id}</summary>\n\n\`\`\`text\n${e.output.slice(-1500).replaceAll("```", "'''")}\n\`\`\`\n</details>`);
  return [
    PR_HEADLINE[record.outcome],
    "", "### Claims in the description", "| Verdict | Claim | Why |", "| --- | --- | --- |", ...claims,
    "", "### Checks on a clean machine", "| Result | Check |", "| --- | --- |", ...checks,
    "", "### What the agents found", ...agents.flatMap((a) => [a, ""]),
    ...logs,
    "",
    `_Perjury, from a court on Fly.io Sprites. Agents explain; code decides.${courtroom ? ` [Courtroom](${courtroom})` : ""}_`,
  ].join("\n");
}
