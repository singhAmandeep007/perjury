/**
 * The court's door. It does one thing: receive GitHub's webhook.
 *
 * @example PORT=8080 node src/server.ts
 */
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join } from "node:path";

import { type CourtConfig, handleWebhook } from "./webhook.ts";

const ROOT = join(import.meta.dirname, "..");
const PORT = Number(process.env.PORT ?? 8080);

function send(res: ServerResponse, status: number, body: string): void {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" });
  res.end(body);
}

/** Written at deploy time. */
async function readConfig(): Promise<CourtConfig> {
  return JSON.parse(await readFile(join(ROOT, "court.json"), "utf8"));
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
      return send(res, 202, await handleWebhook(JSON.parse(await readBody(req)), await readConfig()));
    }
    if (req.method === "GET" && pathname === "/") return send(res, 200, "Perjury: comment /perjury on a pull request.");
    send(res, 404, "Not found.");
  } catch (error) {
    console.error(error);
    send(res, 500, "The court is in recess.");
  }
}).listen(PORT, () => console.log(`Court in session on :${PORT}`));
