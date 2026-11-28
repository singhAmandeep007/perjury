/**
 * The courtroom: a read-only page over the saved trial records, plus the GitHub webhook.
 * A visitor cannot start a trial: only a "/perjury" comment by the repository owner can.
 *
 * @example PORT=8080 node src/server.ts
 */
import { readdir, readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join } from "node:path";

import { type CourtConfig, handleWebhook } from "./webhook.ts";

const ROOT = join(import.meta.dirname, "..");
const PORT = Number(process.env.PORT ?? 8080);

function send(res: ServerResponse, status: number, type: string, body: string): void {
  res.writeHead(status, {
    "Content-Type": `${type}; charset=utf-8`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

const json = (res: ServerResponse, value: unknown) => send(res, 200, "application/json", JSON.stringify(value));

async function readTrials(): Promise<{ startedAt: string }[]> {
  const dir = join(ROOT, "data/trials");
  const names = await readdir(dir).catch(() => [] as string[]);
  const records = await Promise.all(
    names.filter((n) => n.endsWith(".json")).map(async (n) => JSON.parse(await readFile(join(dir, n), "utf8"))),
  );
  return records.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

/** Written at deploy time; without it the webhook is off. */
async function readConfig(): Promise<CourtConfig | null> {
  const text = await readFile(join(ROOT, "court.json"), "utf8").catch(() => null);
  return text ? JSON.parse(text) : null;
}

async function readBody(req: IncomingMessage): Promise<string> {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 1_000_000) throw new Error("Body too large");
  }
  return body;
}

createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url ?? "/", "http://court");
    if (req.method === "POST" && pathname === "/webhook") {
      const config = await readConfig();
      if (!config) return send(res, 404, "text/plain", "Not found.");
      // GitHub sends a form field unless the hook is set to JSON; the deploy sets JSON.
      return send(res, 202, "text/plain", await handleWebhook(JSON.parse(await readBody(req)), config));
    }
    if (req.method !== "GET") return send(res, 405, "text/plain", "The court is read-only.");
    if (pathname === "/") return send(res, 200, "text/html", await readFile(join(ROOT, "public/index.html"), "utf8"));
    if (pathname === "/architecture.png") {
      res.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "max-age=300", "X-Content-Type-Options": "nosniff" });
      return res.end(await readFile(join(ROOT, "docs/diagrams/architecture.png")));
    }
    if (pathname === "/api/trials") return json(res, await readTrials());
    if (pathname === "/api/live") {
      const live = await readFile(join(ROOT, "data/live.json"), "utf8").catch(() => "null");
      return send(res, 200, "application/json", live);
    }
    send(res, 404, "text/plain", "Not found.");
  } catch (error) {
    console.error(error);
    send(res, 500, "text/plain", "The court is in recess.");
  }
}).listen(PORT, () => console.log(`Court in session on :${PORT}`));
