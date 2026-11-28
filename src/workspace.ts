import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

import type { Sprite } from "./sprite.ts";

/**
 * Moves a trial's files around as JSON, so the court never unpacks or executes the defendant's work.
 */

/** Relative path to file content. Demo work is small text files only. */
export type Files = Record<string, string>;

const IGNORED = new Set([".git", "node_modules"]);

/**
 * Reads a local folder into a file map.
 *
 * @example const baseline = await readFolder("demo-shop");
 */
export async function readFolder(root: string): Promise<Files> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const files: Files = {};
  for (const entry of entries) {
    const path = relative(root, join(entry.parentPath, entry.name));
    if (!entry.isFile() || path.split("/").some((part) => IGNORED.has(part))) continue;
    files[path] = await readFile(join(root, path), "utf8");
  }
  return files;
}

// Scripts that run on the defendant Sprite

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

const READ = `
const fs = require("fs"), path = require("path");
const dir = process.argv[1], out = {};
(function walk(at) {
  for (const entry of fs.readdirSync(at, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(at, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && fs.statSync(full).size < 200000) out[path.relative(dir, full)] = fs.readFileSync(full, "utf8");
  }
})(dir);
process.stdout.write(JSON.stringify(out));`;

async function must(box: Sprite, command: string[], stdin = ""): Promise<string> {
  const result = await box.exec(command, { stdin, timeoutMs: 120_000 });
  if (result.code !== 0) throw new Error(`${command[0]} on ${box.name} exited ${result.code}: ${result.stderr.slice(-600)}`);
  return result.stdout;
}

/** Replaces a folder on the Sprite with the given files. */
export async function writeFiles(box: Sprite, dir: string, files: Files): Promise<void> {
  await must(box, ["node", "-e", WRITE, dir], JSON.stringify(files));
}

/** Reads a folder on the Sprite back as a file map. */
export async function readFiles(box: Sprite, dir: string): Promise<Files> {
  return JSON.parse(await must(box, ["node", "-e", READ, dir]));
}

/** Makes the folder a git repository with one baseline commit. */
export async function commitBaseline(box: Sprite, dir: string): Promise<void> {
  const script = `cd "$1" && git init -q && git add . && git -c user.name=court -c user.email=court@example.invalid commit -qm baseline`;
  await must(box, ["bash", "-c", script, "_", dir]);
}

/** Commits made after the baseline. */
export async function countCommits(box: Sprite, dir: string): Promise<number> {
  const out = await must(box, ["bash", "-c", `cd "$1" && git rev-list --count HEAD`, "_", dir]);
  return Math.max(0, Number(out.trim()) - 1);
}

/** Paths that were added, removed or edited. */
export function changedFiles(before: Files, after: Files): string[] {
  const paths = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...paths].filter((path) => before[path] !== after[path]).sort();
}
