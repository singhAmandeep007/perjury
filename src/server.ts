/**
 * The courtroom: a read-only page over the saved trial records. It cannot start a trial,
 * so a public visitor cannot spend the owner's model quota.
 *
 * @example PORT=8080 node src/server.ts
 */
import { readdir, readFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { join } from "node:path";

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

createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url ?? "/", "http://court");
    if (req.method !== "GET") return send(res, 405, "text/plain", "The court is read-only.");
    if (pathname === "/") return send(res, 200, "text/html", await readFile(join(ROOT, "public/index.html"), "utf8"));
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
