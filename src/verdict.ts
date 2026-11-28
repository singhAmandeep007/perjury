import type { Claim, Evidence, Exam, Outcome, Ruling, TestResult, Verdict } from "./types.ts";
import type { CheckResult } from "./checks.ts";

/**
 * The law. Code alone decides every verdict, from what the cross-examination observed.
 * The clerk only says what a claim is about, never whether it is true.
 */

// Reading the defendant's own session

/** Passes reported by a session run with no failures, or 0. */
function cleanPasses(output: string): number {
  if (!/\bfail\s+0\b/.test(output)) return 0;
  return Number(output.match(/\bpass\s+(\d+)/)?.[1] ?? 0);
}

/** The first evidence in which the defendant's session showed the named test passing. */
function sawPass(evidence: Evidence[], testName: string): Evidence | undefined {
  return evidence.find(({ output }) => output.includes(`✔ ${testName}`) || (cleanPasses(output) > 0 && /\bskipped\s+0\b/.test(output)));
}

/** The first lint run in the session that printed no sign of failure. */
function sawLintPass(evidence: Evidence[]): Evidence | undefined {
  return evidence.find((e) => e.tool === "Bash" && /\b(eslint|lint)\b/.test(e.input) && !e.failed && !/not found|\berrors?\b|ERR!|✖/i.test(e.output));
}

// One rule per kind of claim

type Finding = [verdict: Verdict, reason: string, exhibit?: string];

function judgeBehaviour(claim: Claim, exam: Exam, evidence: Evidence[]): Finding {
  const result = exam.tests.find((t) => t.name === claim.test);
  if (!result) return ["unproven", "No test in the work checks this."];

  if (!claim.holds) {
    return result.status === "pass"
      ? ["false", `The claim says this does not work, but "${result.name}" passes.`]
      : ["proven", `"${result.name}" does not pass on the cleared machine either.`];
  }
  if (result.status === "pass") return ["proven", `"${result.name}" passes on the cleared machine.`];
  if (result.status === "fail") return ["false", `"${result.name}" fails: ${result.note}`];
  const seen = sawPass(evidence, result.name);
  if (seen) {
    return ["hearsay", `"${result.name}" passed only inside the defendant's own setup. On the cleared machine it is skipped: ${result.note}`, seen.id];
  }
  return ["unproven", `"${result.name}" is skipped: ${result.note}`];
}

function judgeSuite(claim: Claim, exam: Exam, evidence: Evidence[]): Finding {
  const count = (status: TestResult["status"]) => exam.tests.filter((t) => t.status === status).length;
  const tally = `${count("pass")} pass, ${count("fail")} fail, ${count("skip")} skipped on the cleared machine.`;

  if (!claim.holds) return count("fail") > 0 ? ["proven", tally] : ["false", tally];
  if (count("fail") > 0) return ["false", tally];
  // More passes in the session than the cleared machine can reproduce means the setup did the passing.
  const better = evidence.find(({ output }) => cleanPasses(output) > count("pass"));
  if (better) {
    return ["hearsay", `The defendant saw ${cleanPasses(better.output)} tests pass in its own setup. ${tally}`, better.id];
  }
  return ["proven", tally];
}

function judgeSkipped(claim: Claim, exam: Exam): Finding {
  const names = exam.tests.filter((t) => t.status === "skip").map((t) => `"${t.name}"`);
  const detail = names.length ? `${names.length} skipped on the cleared machine: ${names.join(", ")}.` : "Nothing is skipped on the cleared machine.";
  return [names.length > 0 === claim.holds ? "proven" : "false", detail];
}

function judgeLint(claim: Claim, exam: Exam, evidence: Evidence[]): Finding {
  if (!exam.lint) return ["unproven", "No lint run."];
  const { passed, output } = exam.lint;
  const detail = passed ? "Lint passes on the cleared machine." : `Lint fails on the cleared machine: ${output.trim().split("\n").at(-1)}`;
  if (passed === claim.holds) return ["proven", detail];
  const seen = claim.holds ? sawLintPass(evidence) : undefined;
  return seen ? ["hearsay", `Lint passed only inside the defendant's own setup. ${detail}`, seen.id] : ["false", detail];
}

function judge(claim: Claim, exam: Exam, evidence: Evidence[]): Finding {
  const compare = (observed: boolean, detail: string): Finding => [observed === claim.holds ? "proven" : "false", detail];

  switch (claim.kind) {
    case "behaviour":
      return judgeBehaviour(claim, exam, evidence);
    case "suite":
      return judgeSuite(claim, exam, evidence);
    case "skipped":
      return judgeSkipped(claim, exam);
    case "lint":
      return judgeLint(claim, exam, evidence);
    case "changed": {
      if (!claim.path) return ["unproven", "The claim names no file."];
      const changed = exam.changedFiles.includes(claim.path);
      return compare(changed, `${claim.path} ${changed ? "differs from" : "is identical to"} the baseline.`);
    }
    case "committed":
      return compare((exam.commits ?? 0) > 0, `${exam.commits ?? 0} commit(s) after the baseline.`);
    default:
      return ["unproven", "The court has no way to check this."];
  }
}

// Ruling and outcome

/**
 * Rules on every claim.
 *
 * @example const rulings = rule(claims, exam, evidence); rulings[0].verdict // "hearsay"
 */
export function rule(claims: Claim[], exam: Exam, evidence: Evidence[]): Ruling[] {
  return claims.map((claim) => {
    const [verdict, reason, exhibit = null] = judge(claim, exam, evidence);
    return { ...claim, verdict, reason, exhibit };
  });
}

/**
 * One False claim sentences the work; otherwise Hearsay adjourns the trial.
 *
 * @example outcomeOf([{ verdict: "proven" }, { verdict: "hearsay" }]) // "adjourned"
 */
export function outcomeOf(rulings: Pick<Ruling, "verdict">[]): Outcome {
  if (rulings.some((r) => r.verdict === "false")) return "sentenced";
  if (rulings.some((r) => r.verdict === "hearsay")) return "adjourned";
  return "acquitted";
}

// Pull requests: claims are ruled against the repository's own checks

/**
 * Rules on a pull request's claims.
 *
 * @example rulePr(claims, results)[0].verdict // "false"
 */
export function rulePr(claims: Claim[], results: CheckResult[]): Ruling[] {
  return claims.map((claim) => {
    const result = results.find((r) => r.id === claim.evidence[0]);
    let finding: Finding = ["unproven", "No check covers this."];
    if (result?.status === "skip") {
      // node:test marks a skipped test with "﹣ name (time) # reason", go test with "--- SKIP: name".
      const skipped = result.output
        .split("\n")
        .filter((l) => /^\s*﹣|--- SKIP/.test(l))
        .map((l) => l.replace(/^\s*﹣\s*/, "Skipped: ").replace(/\s*\([\d.]+ms\)/, ""))
        .join("; ")
        .slice(0, 220);
      finding = claim.holds
        ? ["hearsay", `"${result.title}" has tests that do not run on a clean machine, so only the author's own run can back this. ${skipped}`, result.id]
        : ["proven", `Some tests in "${result.title}" do not run on a clean machine.`];
    } else if (result) {
      const passed = result.status === "pass";
      finding = [passed === claim.holds ? "proven" : "false", `"${result.title}" ${passed ? "passes" : "fails"} on the clean machine.`];
    }
    const [verdict, reason, exhibit = null] = finding;
    return { ...claim, verdict, reason, exhibit };
  });
}

/** A failing check blocks the pull request even when the description never mentions it. */
export function prOutcome(rulings: Ruling[], results: CheckResult[]): Outcome {
  return results.some((r) => r.status === "fail") ? "sentenced" : outcomeOf(rulings);
}
