import type { Sprite } from "./sprite.ts";
import { type Files, writeFiles } from "./workspace.ts";

/**
 * A repository says how it is judged in `perjury.json`. The court reads that file from the
 * base branch, so a pull request cannot rewrite its own checks.
 */

export interface Check {
  id: string;
  /** Which agent looks after it, such as "frontend" or "backend". */
  area: string;
  title: string;
  run: string;
}

export interface CheckResult extends Check {
  /** "skip" means it passed only because some of its tests did not run. */
  status: "pass" | "fail" | "skip";
  output: string;
}

const CONFIG = "perjury.json";
/** Files the court always takes from the base branch. */
const COURT_OWNED = (path: string) => path === CONFIG || path.startsWith("ci/");
const DIR = "/home/sprite/pr";

/**
 * The pull request's files, with the checks themselves taken from the base branch.
 *
 * @example const work = courtFiles(baseFiles, headFiles);
 */
export function courtFiles(base: Files, head: Files): Files {
  const keep = Object.entries(head).filter(([path]) => !COURT_OWNED(path));
  const owned = Object.entries(base).filter(([path]) => COURT_OWNED(path));
  return Object.fromEntries([...keep, ...owned]);
}

/** Reads the check list from the base branch's files. */
export function loadChecks(base: Files): Check[] {
  if (!base[CONFIG]) throw new Error(`The base branch has no ${CONFIG}`);
  const { checks } = JSON.parse(base[CONFIG]);
  if (!Array.isArray(checks) || checks.length === 0) throw new Error(`${CONFIG} lists no checks`);
  return checks;
}

function statusOf(code: number, output: string): CheckResult["status"] {
  if (code !== 0) return "fail";
  return /^ℹ skipped [1-9]|--- SKIP|no tests to run/m.test(output) ? "skip" : "pass";
}

/**
 * Runs every check with an empty environment.
 *
 * @example const results = await runChecks(defendant, work, loadChecks(base));
 */
export async function runChecks(box: Sprite, files: Files, checks: Check[], onStep: (step: string) => unknown): Promise<CheckResult[]> {
  await writeFiles(box, DIR, files);
  const script = `cd ${DIR} && env -i HOME=/tmp/court-home PATH="$PATH" GOTOOLCHAIN=local timeout 240 bash -c "$1" 2>&1`;
  const results: CheckResult[] = [];
  for (const check of checks) {
    await onStep(`Checking: ${check.title}`);
    const { code, stdout } = await box.exec(["bash", "-lc", script, "_", check.run], { timeoutMs: 300_000 });
    const output = stdout.replace(/^.*line editing not enabled\n/gm, "").trim();
    results.push({ ...check, status: statusOf(code, output), output: output.slice(-3000) });
  }
  return results;
}
