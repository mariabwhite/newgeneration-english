import { readdirSync, statSync } from "node:fs";
import path from "node:path";

const [artifact] = process.argv.slice(2);
if (!artifact || !statSync(artifact, { throwIfNoEntry: false })?.isDirectory()) {
  console.error("Usage: node scripts/check-private-release.mjs <publish-directory>");
  process.exit(2);
}

const privateDirectories = new Set([
  "cabinet/documents/_v",
  "cabinet/documents/vault-contracts",
  "cabinet/vault",
]);
let blocked = 0;
function inspect(directory, relative = "") {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const name = entry.name.toLowerCase();
    const route = relative ? `${relative}/${name}` : name;
    const secretConfig = /^(?:\.env|\.dev\.vars)(?:\..*)?$/.test(name) &&
      name !== ".env.example" && name !== ".dev.vars.example";
    if (privateDirectories.has(route) || secretConfig ||
        /^supabase-config(?:\..+)?\.md$/.test(name) || entry.isSymbolicLink()) {
      blocked++;
    } else if (entry.isDirectory()) {
      inspect(path.join(directory, entry.name), route);
    }
  }
}

inspect(path.resolve(artifact));
if (blocked) {
  console.error(`Publish check failed: ${blocked} blocked paths.`);
  process.exitCode = 1;
} else {
  console.log("Publish check passed.");
}
