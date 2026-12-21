import { execSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = join(root, "public", "build-meta.json");
const args = process.argv.slice(2);
const isDev = args.includes("--dev");
const ifMissing = args.includes("--if-missing");

if (ifMissing && existsSync(outPath)) {
  process.exit(0);
}

function getGitSha() {
  try {
    return execSync("git rev-parse --short=7 HEAD", {
      cwd: root,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString("utf8")
      .trim();
  } catch {
    return "local";
  }
}

const now = new Date();
const stamp = now
  .toISOString()
  .replace(/[-:TZ.]/g, "")
  .slice(0, 14);
const gitSha = getGitSha();

const payload = isDev
  ? {
      buildId: "dev",
      builtAt: now.toISOString(),
      gitSha,
    }
  : {
      buildId: `${stamp}-${gitSha}`,
      builtAt: now.toISOString(),
      gitSha,
    };

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
console.log(`[release] wrote public/build-meta.json (buildId=${payload.buildId})`);
