import type { CheckResult, Claim, Outcome, Ruling, Verdict } from "./types.ts";

/**
 * The law. Code alone decides every verdict, from what the checks showed on a clean machine.
 * The clerk only says what a claim is about, and the jurors only explain.
 */

type Judgement = [verdict: Verdict, reason: string];

/** node:test marks a skipped test with "﹣ name (time) # reason", go test with "--- SKIP: name". */
function skippedTests(output: string): string {
  return output
    .split("\n")
    .filter((line) => /^\s*﹣|--- SKIP/.test(line))
    .map((line) => line.replace(/^\s*﹣\s*/, "Skipped: ").replace(/\s*\([\d.]+ms\)/, ""))
    .join("; ")
    .slice(0, 220);
}

function judge(claim: Claim, result: CheckResult | undefined): Judgement {
  if (!result) return ["unproven", "No check covers this."];
  if (result.status === "skip") {
    return claim.holds
      ? ["hearsay", `Some tests in "${result.title}" do not run on a clean machine, so only the author's own run can back this. ${skippedTests(result.output)}`]
      : ["proven", `Some tests in "${result.title}" do not run on a clean machine.`];
  }
  const passed = result.status === "pass";
  return [passed === claim.holds ? "proven" : "false", `"${result.title}" ${passed ? "passes" : "fails"} on the clean machine.`];
}

/**
 * Rules on every claim.
 *
 * @example rule(claims, results)[0].verdict // "false"
 */
export function rule(claims: Claim[], results: CheckResult[]): Ruling[] {
  return claims.map((claim) => {
    const [verdict, reason] = judge(claim, results.find((r) => r.id === claim.check));
    return { ...claim, verdict, reason };
  });
}

/**
 * A False claim or any failing check sentences the pull request, even if the description never
 * mentions that check. Otherwise Hearsay adjourns it.
 *
 * @example outcomeOf([{ verdict: "hearsay" }], []) // "adjourned"
 */
export function outcomeOf(rulings: Pick<Ruling, "verdict">[], results: Pick<CheckResult, "status">[]): Outcome {
  if (rulings.some((r) => r.verdict === "false") || results.some((r) => r.status === "fail")) return "sentenced";
  if (rulings.some((r) => r.verdict === "hearsay")) return "adjourned";
  return "acquitted";
}
