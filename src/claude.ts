import { spawn } from "node:child_process";

/**
 * One Claude call with no tools, because pull request text is untrusted, that must answer
 * in the given JSON shape.
 *
 * @example const { finding } = await askClaude(prompt, JSON.stringify(schema));
 */
export function askClaude(prompt: string, schema: string): Promise<any> {
  const args = [
    "-p",
    "--model", "sonnet",
    "--tools", "",
    "--strict-mcp-config",
    "--setting-sources", "",
    "--no-session-persistence",
    "--output-format", "json",
    "--json-schema", schema,
  ];
  return new Promise((resolve, reject) => {
    const child = spawn("claude", args, { timeout: 240_000 });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) return reject(new Error(`Claude failed (${code}): ${(stderr || stdout).slice(-600)}`));
      try {
        const reply = JSON.parse(stdout);
        if (!reply.structured_output) throw new Error(`Claude gave no structured answer: ${String(reply.result).slice(0, 300)}`);
        resolve(reply.structured_output);
      } catch (error) {
        reject(error);
      }
    });
    child.stdin.end(prompt);
  });
}
