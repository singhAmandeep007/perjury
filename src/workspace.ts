import type { Sprite } from "./sprite.ts";

/**
 * Moves files around as a map of path to content, so the court never unpacks or runs
 * a pull request's code on its own machine.
 */

export type Files = Record<string, string>;

/** Runs on the Sprite that will execute the checks. */
const WRITE = `
const fs = require("fs"), path = require("path");
const dir = process.argv[1];
const files = JSON.parse(fs.readFileSync(0, "utf8"));
fs.rmSync(dir, { recursive: true, force: true });
for (const [name, body] of Object.entries(files)) {
  const target = path.join(dir, name);
  if (!target.startsWith(dir + path.sep)) throw new Error("path escapes the folder: " + name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, body);
}`;

/**
 * Replaces a folder on the Sprite with the given files.
 *
 * @example await writeFiles(defendant, "/home/sprite/pr", { "main.go": "package main" });
 */
export async function writeFiles(box: Sprite, dir: string, files: Files): Promise<void> {
  const result = await box.exec(["node", "-e", WRITE, dir], { stdin: JSON.stringify(files), timeoutMs: 120_000 });
  if (result.code !== 0) throw new Error(`Writing files on ${box.name} failed: ${result.stderr.slice(-600)}`);
}

/** Paths that were added, removed or edited. */
export function changedFiles(before: Files, after: Files): string[] {
  const paths = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...paths].filter((path) => before[path] !== after[path]).sort();
}
