import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const command = process.argv[2];
if (command !== "preview" && command !== "deploy") {
  throw new Error("Usage: node scripts/cloudflare.mjs <preview|deploy>");
}

const cliPath = fileURLToPath(new URL("../node_modules/@opennextjs/cloudflare/dist/cli/index.js", import.meta.url));
const environment = { ...process.env, ATELIER_CLOUDFLARE: "1" };

function run(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cliPath, ...args], { stdio: "inherit", env: environment });
    child.once("error", reject);
    child.once("exit", (code) => code === 0 ? resolve() : reject(new Error(`OpenNext exited with code ${code}`)));
  });
}

await run(["build"]);
await run([command]);
