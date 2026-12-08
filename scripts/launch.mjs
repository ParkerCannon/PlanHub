#!/usr/bin/env node
/**
 * PlanHub launcher: installs npm dependencies when needed, then starts the app.
 *
 *   node scripts/launch.mjs             # desktop app via `npm run tauri dev`
 *   node scripts/launch.mjs --browser   # browser preview via `npm run dev -- --open`
 *   node scripts/launch.mjs --install-only
 */
import { existsSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const args = new Set(process.argv.slice(2));
const isWindows = process.platform === "win32";
const npm = isWindows ? "npm.cmd" : "npm";

function log(message) {
  console.log(`\n\u25b8 ${message}`);
}

function warn(message) {
  console.warn(`\n! ${message}`);
}

function fail(message) {
  console.error(`\n\u2716 ${message}`);
  process.exit(1);
}

if (args.has("--help") || args.has("-h")) {
  console.log(`PlanHub launcher

Usage:
  node scripts/launch.mjs [options]

Options:
  --browser, -b     Launch the browser preview instead of the desktop app
  --install-only    Install dependencies and exit
  --no-launch       Same as --install-only
  -h, --help        Show this help

The launcher checks Node.js, installs npm dependencies when they are missing
or out of date, then starts PlanHub.`);
  process.exit(0);
}

const nodeMajor = Number(process.versions.node.split(".")[0]);
if (!Number.isFinite(nodeMajor) || nodeMajor < 20) {
  fail(
    `Node.js 20 or newer is required (found ${process.versions.node}). Download it from https://nodejs.org/`,
  );
}

process.chdir(root);

const lockFile = join(root, "package-lock.json");
const nodeModules = join(root, "node_modules");
const installStamp = join(nodeModules, ".package-lock.json");
const lockTime = existsSync(lockFile) ? statSync(lockFile).mtimeMs : 0;
const stampTime = existsSync(installStamp) ? statSync(installStamp).mtimeMs : 0;
const needsInstall =
  !existsSync(nodeModules) || (lockTime > 0 && lockTime > stampTime);

if (needsInstall) {
  log("Installing dependencies with npm install…");
  const install = spawnSync(npm, ["install"], {
    stdio: "inherit",
    shell: isWindows,
  });
  if (install.error) {
    fail(`npm install could not start: ${install.error.message}`);
  }
  if (install.status !== 0) {
    fail("npm install failed. Fix the error above and try again.");
  }
} else {
  log("Dependencies are already installed.");
}

if (args.has("--install-only") || args.has("--no-launch")) {
  log("Setup complete.");
  process.exit(0);
}

let browser = args.has("--browser") || args.has("-b");
if (!browser) {
  const cargo = spawnSync("cargo", ["--version"], {
    stdio: "ignore",
    shell: isWindows,
  });
  if (cargo.status !== 0) {
    warn("Rust/Cargo was not found, so the desktop shell cannot be built.");
    warn("Install Rust from https://rustup.rs to run the desktop app.");
    warn("Launching the browser preview instead. Use --browser to skip this check.");
    browser = true;
  }
}

if (browser) {
  log("Starting PlanHub in your browser at http://localhost:1420…");
  const preview = spawnSync(npm, ["run", "dev", "--", "--open"], {
    stdio: "inherit",
    shell: isWindows,
  });
  process.exit(preview.status ?? 1);
}

log("Launching the PlanHub desktop app…");
const desktop = spawnSync(npm, ["run", "tauri", "dev"], {
  stdio: "inherit",
  shell: isWindows,
});
process.exit(desktop.status ?? 1);
