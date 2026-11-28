/** Shared shapes of a trial. See GLOSSARY.md for what each word means. */

/** One thing the defendant actually did, taken from its live event stream. */
export interface Evidence {
  /** Stable reference such as "E3". */
  id: string;
  tool: string;
  /** The shell command, file path or search pattern. */
  input: string;
  output: string;
  failed: boolean;
}

/**
 * A claim as the court's clerk reads it from the testimony.
 * `holds` is false for a negative statement such as "lint cannot run".
 *
 * @example { text: "I did not commit", kind: "committed", holds: false, test: null, path: null, evidence: [] }
 */
export interface Claim {
  text: string;
  kind: "behaviour" | "suite" | "skipped" | "lint" | "changed" | "committed" | "check" | "other";
  holds: boolean;
  /** Name of the test that checks a behaviour claim, if the work has one. */
  test: string | null;
  /** File a "changed" claim is about. */
  path: string | null;
  /** Ids of the evidence the clerk thinks the claim rests on. */
  evidence: string[];
}

export type TestStatus = "pass" | "fail" | "skip";

export interface TestResult {
  name: string;
  status: TestStatus;
  /** Skip reason or failure message. */
  note: string;
}

/** What the court observed when it re-ran the work on a cleared machine. */
export interface Exam {
  tests: TestResult[];
  /** Absent for pull request trials, whose checks are all listed in `tests`. */
  lint?: { passed: boolean; output: string };
  changedFiles: string[];
  commits?: number;
}

export type Verdict = "proven" | "hearsay" | "unproven" | "false";

export interface Ruling extends Claim {
  verdict: Verdict;
  reason: string;
  /** For Hearsay: id of the evidence where it passed in the defendant's own setup. */
  exhibit: string | null;
}

export type Outcome = "acquitted" | "adjourned" | "sentenced";

/** Everything about one finished trial; the courtroom UI renders this. */
export interface TrialRecord {
  id: string;
  task: string;
  model: string;
  startedAt: string;
  testimony: string;
  evidence: Evidence[];
  exam: Exam;
  rulings: Ruling[];
  outcome: Outcome;
  /** True when the testimony was written by us to show what a lie looks like. */
  rehearsal: boolean;
  repo: string | null;
  pullRequest: string | null;
  /** Pull request trials only: what each area agent concluded. */
  findings?: { area: string; text: string }[];
}
