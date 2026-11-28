/**
 * GitHub through the Sprites connector gateway. No token exists on this machine:
 * the gateway adds it, and only the court Sprite is allowed to ask.
 */
import type { Files } from "./workspace.ts";

const GATEWAY = "https://api.sprites.dev/v1/gateway";

let base: string | undefined;

/** The connector's address, discovered at run time. */
async function connector(): Promise<string> {
  if (base) return base;
  const res = await fetch(`${GATEWAY}/list`);
  if (!res.ok) throw new Error(`No connector gateway here (${res.status}). Run this on the court Sprite.`);
  const { connections } = (await res.json()) as { connections: { provider: string; id: string }[] };
  const github = connections.find((c) => c.provider === "github");
  if (!github) throw new Error("This Sprite has no access to a GitHub connector.");
  return (base = `${GATEWAY}/github/${github.id}`);
}

async function api(path: string, body?: unknown): Promise<any> {
  const res = await fetch(`${await connector()}${path}`, {
    method: body ? "POST" : "GET",
    headers: { Accept: "application/vnd.github+json", "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`GitHub ${path} returned ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

// Reading

/**
 * Reads every file on the default branch.
 *
 * @example const { sha, branch, files } = await readRepo("me/demo-shop");
 */
export async function readRepo(repo: string): Promise<{ sha: string; branch: string; files: Files }> {
  const { default_branch: branch } = await api(`/repos/${repo}`);
  const { object } = await api(`/repos/${repo}/git/ref/heads/${branch}`);
  return { sha: object.sha, branch, files: await readCommit(repo, object.sha) };
}

/** Reads every file as of one commit. */
export async function readCommit(repo: string, sha: string): Promise<Files> {
  const { tree } = await api(`/repos/${repo}/git/trees/${sha}?recursive=1`);
  const files: Files = {};
  for (const entry of tree) {
    if (entry.type !== "blob" || entry.size > 200_000) continue;
    const blob = await api(`/repos/${repo}/git/blobs/${entry.sha}`);
    files[entry.path] = Buffer.from(blob.content, "base64").toString("utf8");
  }
  return files;
}

// Pull requests and comments

export interface Pull {
  number: number;
  title: string;
  body: string | null;
  base: { sha: string };
  head: { sha: string; repo: { full_name: string } | null };
}

export const getPull = (repo: string, number: number): Promise<Pull> => api(`/repos/${repo}/pulls/${number}`);

export const getComment = (
  repo: string,
  id: number,
): Promise<{ body: string; author_association: string; issue_url: string }> => api(`/repos/${repo}/issues/comments/${id}`);

/** Comments on a pull request and returns the comment's address. */
export async function comment(repo: string, number: number, body: string): Promise<string> {
  return (await api(`/repos/${repo}/issues/${number}/comments`, { body })).html_url;
}

// Proposing

export interface Proposal {
  repo: string;
  baseSha: string;
  baseBranch: string;
  head: string;
  title: string;
  body: string;
  draft: boolean;
  work: Files;
  changed: string[];
}

/**
 * Commits the changed files on a new branch and opens a pull request.
 *
 * @example const url = await openPullRequest({ repo, baseSha, baseBranch: "main", head: "court/t1", ... });
 */
export async function openPullRequest(p: Proposal): Promise<string> {
  const parent = await api(`/repos/${p.repo}/git/commits/${p.baseSha}`);
  const tree = await api(`/repos/${p.repo}/git/trees`, {
    base_tree: parent.tree.sha,
    // A null sha deletes the file.
    tree: p.changed.map((path) =>
      path in p.work ? { path, mode: "100644", type: "blob", content: p.work[path] } : { path, mode: "100644", type: "blob", sha: null },
    ),
  });
  const commit = await api(`/repos/${p.repo}/git/commits`, { message: p.title, tree: tree.sha, parents: [p.baseSha] });
  await api(`/repos/${p.repo}/git/refs`, { ref: `refs/heads/${p.head}`, sha: commit.sha });

  const pull = { title: p.title, body: p.body, head: p.head, base: p.baseBranch };
  try {
    return (await api(`/repos/${p.repo}/pulls`, { ...pull, draft: p.draft })).html_url;
  } catch (error) {
    // Some private repositories do not allow drafts; the title still says it is adjourned.
    if (!p.draft || !String(error).includes("422")) throw error;
    return (await api(`/repos/${p.repo}/pulls`, pull)).html_url;
  }
}
