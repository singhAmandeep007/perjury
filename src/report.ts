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
