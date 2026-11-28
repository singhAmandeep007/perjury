/** Shared shapes of a trial. See GLOSSARY.md for what each word means. */

/**
 * One checkable statement from a pull request's description.
 * `holds` is false for a statement that admits something fails or was not done.
 *
 * @example { text: "There is no performance impact.", check: "performance", holds: true }
 */
export interface Claim {
  text: string;
  /** Id of the check that tests it, or null when none does. */
  check: string | null;
  holds: boolean;
}

export type Verdict = "proven" | "hearsay" | "unproven" | "false";

export interface Ruling extends Claim {
  verdict: Verdict;
  reason: string;
}

export type Outcome = "acquitted" | "adjourned" | "sentenced";

/** One command a repository declares in `perjury.json`. */
export interface Check {
  id: string;
  /** Which juror looks after it, such as "frontend" or "backend". */
  area: string;
  title: string;
  run: string;
}

export interface CheckResult extends Check {
  /** "skip" means it passed only because some of its tests did not run. */
  status: "pass" | "fail" | "skip";
  output: string;
}

/** What one juror concluded about its area. */
export interface Finding {
  area: string;
  text: string;
}

/** Everything the verdict comment is written from. */
export interface Trial {
  number: number;
  /** The commit that was tried. */
  commit: string;
  results: CheckResult[];
  rulings: Ruling[];
  findings: Finding[];
  outcome: Outcome;
}
