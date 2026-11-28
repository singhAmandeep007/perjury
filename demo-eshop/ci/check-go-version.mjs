// The Go version must agree everywhere it is written down. Nothing is built or run.
import { readFileSync } from "node:fs";

const read = (file, pattern) => readFileSync(file, "utf8").match(pattern)?.[1] ?? "missing";
const versions = {
  "backend/go.mod": read("backend/go.mod", /^go (\d+\.\d+)/m),
  Dockerfile: read("Dockerfile", /golang:(\d+\.\d+)/),
  Jenkinsfile: read("Jenkinsfile", /golang:(\d+\.\d+)/),
};
for (const [file, version] of Object.entries(versions)) console.log(`${file}: Go ${version}`);
if (new Set(Object.values(versions)).size > 1) {
  console.log("FAIL: the Go versions do not match");
  process.exit(1);
}
