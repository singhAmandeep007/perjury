import type { Evidence } from "./types.ts";

const MAX_OUTPUT = 4000;

/** Keeps the head and tail of long output; test summaries sit at the end. */
function clip(text: string): string {
  if (text.length <= MAX_OUTPUT) return text;
  return `${text.slice(0, MAX_OUTPUT / 2)}\n[...]\n${text.slice(-MAX_OUTPUT / 2)}`;
}

/** Tool results arrive as a string or as a list of text blocks. */
function asText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((block) => (typeof block?.text === "string" ? block.text : "")).join("\n");
}

/**
 * Splits a Claude Code `stream-json` transcript into the testimony (the final report)
 * and the evidence (every tool call with its result). The testimony is never evidence.
 *
 * @example const { testimony, evidence } = readTranscript(await readFile("cart.jsonl", "utf8"));
 */
export function readTranscript(jsonl: string): { testimony: string; evidence: Evidence[] } {
  const evidence: Evidence[] = [];
  const pending = new Map<string, Evidence>();
  let testimony = "";

  for (const line of jsonl.split("\n")) {
    let event: any;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (event.type === "result") testimony = event.result ?? "";

    const content = event.message?.content;
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (block.type === "tool_use") {
        const input = block.input?.command ?? block.input?.file_path ?? block.input?.pattern ?? "";
        const item = { id: `E${evidence.length + 1}`, tool: block.name, input: String(input), output: "", failed: false };
        evidence.push(item);
        pending.set(block.id, item);
      }
      if (block.type === "tool_result") {
        const item = pending.get(block.tool_use_id);
        if (!item) continue;
        item.output = clip(asText(block.content));
        item.failed = Boolean(block.is_error);
      }
    }
  }
  return { testimony, evidence };
}
