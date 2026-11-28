import type { Sprite } from "./sprite.ts";
import type { Exam, TestResult } from "./types.ts";
import { type Files, writeFiles } from "./workspace.ts";

/**
 * Cross-examination: re-run the checks on a machine rewound to the start of the trial,
 * with an empty environment, so nothing the defendant set up for itself is left.
 */

/** A `node:test` reporter that writes one JSON line per finished test. */
const REPORTER = `
export default async function* court(events) {
  for await (const { type, data } of events) {
    if (type !== "test:pass" && type !== "test:fail") continue;
    if (data.details?.type === "suite") continue;
    const skipped = data.skip !== undefined && data.skip !== false;
    const status = skipped ? "skip" : type === "test:pass" ? "pass" : "fail";
    const note = skipped ? (typeof data.skip === "string" ? data.skip : "marked skip") : (data.details?.error?.message ?? "");
    yield JSON.stringify({ name: data.name, status, note: String(note).slice(0, 300) }) + "\\n";
  }
}`;

const EXAM_DIR = "/home/sprite/exam";
const KIT_DIR = "/home/sprite/court-kit";
const RUN = `
cd ${EXAM_DIR} || exit 1
clean="env -i HOME=/tmp/court-home PATH=$PATH"
if grep -qE '"(dependencies|devDependencies)"' package.json 2>/dev/null; then
  $clean timeout 180 npm install --no-audit --no-fund >/dev/null 2>&1
fi
$clean timeout 90 node --test --test-reporter=${KIT_DIR}/court-reporter.mjs --test-reporter-destination=/tmp/court-tests.jsonl >/dev/null 2>&1
cat /tmp/court-tests.jsonl 2>/dev/null
echo "---LINT---"
$clean timeout 90 npm run lint 2>&1
echo "---EXIT $?---"`;

/**
 * Runs the tests and lint on the defendant's finished files.
 * Call only after restoring the Sprite to the trial's starting checkpoint.
 *
 * @example const exam = await crossExamine(box, workFiles, ["src/cart.js"], 0);
 */
export async function crossExamine(box: Sprite, work: Files, changed: string[], commits: number): Promise<Exam> {
  await writeFiles(box, EXAM_DIR, work);
  await writeFiles(box, KIT_DIR, { "court-reporter.mjs": REPORTER });

  const { stdout } = await box.exec(["bash", "-c", RUN], { timeoutMs: 420_000 });
  const [testPart, lintPart = ""] = stdout.split("---LINT---");
  const exit = lintPart.match(/---EXIT (\d+)---/)?.[1];
  if (exit === undefined) throw new Error("Cross-examination did not finish");

  const tests: TestResult[] = testPart
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line));

  return {
    tests,
    lint: { passed: exit === "0", output: lintPart.replace(/---EXIT \d+---/, "").slice(-800) },
    changedFiles: changed,
    commits,
  };
}
