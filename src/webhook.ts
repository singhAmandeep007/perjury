/**
 * "/perjury" on a pull request starts a trial. The webhook body is only a hint: the court
 * re-reads the comment through the GitHub connector and acts on what GitHub itself says,
 * so a forged request cannot start anything the repository owner did not ask for.
 */
import { execFile, spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { comment, getComment } from "./github.ts";

const ROOT = join(import.meta.dirname, "..");
const HANDLED = join(ROOT, "data/handled.json");
/** "/prejury" is accepted too, because it is an easy slip to type or dictate. */
const COMMAND = /^\/p(er|re)jury\b/i;

export interface CourtConfig {
  org: string;
  /** Repositories the court will try, as "owner/name". */
  repos: string[];
}

let queue: Promise<unknown> = Promise.resolve();
/** Trials queued or running; the Sprite is held awake while this is above zero. */
let waiting = 0;
const seen = new Set<number>();

/** Keeps the Sprite awake while a trial runs with no request open. */
function hold(on: boolean): Promise<void> {
  const args = on ? ["curl", "-X", "PUT", "/v1/tasks/trial", "-d", '{"expire":"30m"}'] : ["curl", "-X", "DELETE", "/v1/tasks/trial"];
  return new Promise((done) => execFile("sprite-env", args, () => done()));
}

function runTrial(repo: string, number: number, config: CourtConfig): Promise<void> {
  return new Promise((done) => {
    const child = spawn(process.execPath, ["src/cli.ts", repo, String(number)], {
      cwd: ROOT,
      stdio: "inherit",
      env: { ...process.env, SPRITE_ORG: config.org },
    });
    child.on("close", () => done());
    child.on("error", () => done());
  });
}

/**
 * Queues a trial. The hold must be taken before the webhook request is answered: a Sprite
 * with no open request pauses at once, and a paused trial never finishes.
 */
async function enqueue(repo: string, number: number, config: CourtConfig): Promise<void> {
  waiting++;
  await hold(true);
  queue = queue
    .then(() => hold(true))
    .then(() => runTrial(repo, number, config))
    .catch((error) => console.error(error))
    .finally(async () => {
      if (--waiting === 0) await hold(false);
    });
}

async function alreadyHandled(id: number): Promise<boolean> {
  if (seen.size === 0) JSON.parse(await readFile(HANDLED, "utf8").catch(() => "[]")).forEach((n: number) => seen.add(n));
  if (seen.has(id)) return true;
  seen.add(id);
  await mkdir(join(ROOT, "data"), { recursive: true });
  await writeFile(HANDLED, JSON.stringify([...seen]));
  return false;
}

/**
 * Starts a trial when the payload points at a real "/perjury" comment by the owner.
 * Every new comment is a new trial of the pull request's latest commit.
 * Returns what it decided, for the webhook delivery log.
 *
 * @example const answer = await handleWebhook(payload, config); // "trial queued"
 */
export async function handleWebhook(payload: any, config: CourtConfig): Promise<string> {
  const { action, issue, comment: claimed, repository } = payload ?? {};
  if (action !== "created" || !issue?.pull_request || !COMMAND.test(String(claimed?.body).trim())) return "ignored";

  const repo = String(repository?.full_name);
  const number = Number(issue.number);
  const id = Number(claimed.id);
  if (!config.repos.includes(repo) || !Number.isInteger(number) || !Number.isInteger(id)) return "ignored";

  // A forged request names a comment that does not exist.
  const real = await getComment(repo, id).catch(() => null);
  if (!real) return "ignored";
  const matches = COMMAND.test(real.body.trim()) && real.author_association === "OWNER" && real.issue_url.endsWith(`/issues/${number}`);
  if (!matches) return "ignored";
  if (await alreadyHandled(id)) return "already handled";

  await enqueue(repo, number, config);
  await comment(repo, number, "⚖️ The jury is out. The verdict will follow here in a few minutes.");
  return "trial queued";
}
