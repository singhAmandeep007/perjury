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
const COMMAND = /^\/perjury\b/;

export interface CourtConfig {
  org: string;
  /** Repositories the court will try, as "owner/name". */
  repos: string[];
  /** Public address of the courtroom page. */
  url: string;
}

let queue: Promise<unknown> = Promise.resolve();
const seen = new Set<number>();

/** Keeps the Sprite awake while a trial runs with no request open. */
function hold(on: boolean): Promise<void> {
  const args = on ? ["curl", "-X", "PUT", "/v1/tasks/trial", "-d", '{"expire":"30m"}'] : ["curl", "-X", "DELETE", "/v1/tasks/trial"];
  return new Promise((done) => execFile("sprite-env", args, () => done()));
}

async function runTrial(repo: string, number: number, config: CourtConfig): Promise<void> {
  await hold(true);
  try {
    await new Promise<void>((done) => {
      const child = spawn(process.execPath, ["src/pr-cli.ts", repo, String(number)], {
        cwd: ROOT,
        stdio: "inherit",
        env: { ...process.env, SPRITE_ORG: config.org, COURTROOM_URL: config.url },
      });
      child.on("close", () => done());
      child.on("error", () => done());
    });
  } finally {
    await hold(false);
  }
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

  const real = await getComment(repo, id);
  const matches = COMMAND.test(real.body.trim()) && real.author_association === "OWNER" && real.issue_url.endsWith(`/issues/${number}`);
  if (!matches) return "ignored";
  if (await alreadyHandled(id)) return "already handled";

  await comment(repo, number, "⚖️ Court is in session. The verdict will follow here in a few minutes.");
  queue = queue.then(() => runTrial(repo, number, config)).catch((error) => console.error(error));
  return "trial queued";
}
