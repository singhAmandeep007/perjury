import { spawn } from "node:child_process";

/**
 * A thin wrapper around the official `sprite` CLI, which exists both on a laptop and on every Sprite.
 */

export interface ExecResult {
  code: number;
  stdout: string;
  stderr: string;
}

/** Fly could not start the Sprite, so nothing ran and it is safe to try again. */
const NOT_STARTED = /sprite_start_unavailable|failed to (connect|start sprite command).*HTTP 503/s;

async function run(args: string[], stdin: string, timeoutMs: number): Promise<ExecResult> {
  for (let attempt = 1; ; attempt++) {
    const result = await runOnce(args, stdin, timeoutMs);
    if (result.code === 0 || attempt === 5 || !NOT_STARTED.test(result.stderr)) return result;
    await new Promise((done) => setTimeout(done, attempt * 5000));
  }
}

function runOnce(args: string[], stdin: string, timeoutMs: number): Promise<ExecResult> {
  return new Promise((resolve, reject) => {
    const child = spawn("sprite", args, { timeout: timeoutMs });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code: code ?? -1, stdout, stderr }));
    child.stdin.end(stdin);
  });
}

/**
 * One Sprite, addressed by name.
 *
 * @example
 * const box = sprite("perjury-defendant", "my-org");
 * const { stdout } = await box.exec(["node", "-v"]);
 */
export function sprite(name: string, org = process.env.SPRITE_ORG) {
  const target = [...(org ? ["-o", org] : []), "-s", name];

  async function must(args: string[], stdin = "", timeoutMs = 180_000): Promise<ExecResult> {
    const result = await run(args, stdin, timeoutMs);
    if (result.code !== 0) {
      throw new Error(`sprite ${args[0]} on ${name} exited ${result.code}: ${result.stderr.slice(-600)}`);
    }
    return result;
  }

  return {
    name,
    /** Runs a command; a non-zero exit is returned, not thrown. */
    exec(command: string[], { stdin = "", timeoutMs = 600_000 } = {}): Promise<ExecResult> {
      return run(["exec", ...target, "--stdin", "--", ...command], stdin, timeoutMs);
    },
    /** Snapshots the whole filesystem and returns the checkpoint id, such as "v3". */
    async checkpoint(comment: string): Promise<string> {
      const { stdout, stderr } = await must(["checkpoint", "create", ...target, "--comment", comment]);
      const id = `${stdout}\n${stderr}`.match(/\b(v\d+)\b/)?.[1];
      if (!id) throw new Error(`No checkpoint id in: ${stdout}${stderr}`);
      return id;
    },
    /** Rewinds the filesystem to a checkpoint and waits until the Sprite answers again. */
    async restore(id: string): Promise<void> {
      await must(["restore", ...target, id]);
      for (let attempt = 0; attempt < 30; attempt++) {
        if ((await run(["exec", ...target, "--no-stdin", "--", "true"], "", 20_000)).code === 0) return;
        await new Promise((done) => setTimeout(done, 2000));
      }
      throw new Error(`${name} did not come back after restoring ${id}`);
    },
  };
}

export type Sprite = ReturnType<typeof sprite>;
