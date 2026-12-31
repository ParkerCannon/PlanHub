// Build the static latest.json updater manifest from signed Tauri bundles.
// Usage: node scripts/release-manifest.mjs [output-path]
import { existsSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";

const version = JSON.parse(readFileSync("package.json", "utf8")).version;
const tag = process.env.RELEASE_TAG ?? `v${version}`;
const repo = process.env.RELEASE_REPO ?? "ParkerCannon/PlanHub";
const baseUrl = `https://github.com/${repo}/releases/download/${tag}`;
const bundleRoot = "src-tauri/target/release/bundle";
const outPath = process.argv[2] ?? "latest.json";

function signedBundle(dir, extension, platformKey) {
  const folder = join(bundleRoot, dir);
  if (!existsSync(folder)) return null;
  const file = readdirSync(folder).find((name) => name.endsWith(extension));
  if (!file) return null;
  const signature = readFileSync(join(folder, `${file}.sig`), "utf8").trim();
  return {
    key: platformKey,
    value: {
      url: `${baseUrl}/${file}`,
      signature,
    },
  };
}

const entries = [
  signedBundle("nsis", ".exe", "windows-x86_64"),
  signedBundle("msi", ".msi", "windows-x86_64-msi"),
  signedBundle("deb", ".deb", "linux-x86_64"),
  signedBundle("appimage", ".AppImage", "linux-x86_64"),
  signedBundle("app", ".app", "darwin-aarch64"),
  signedBundle("dmg", ".dmg", "darwin-aarch64"),
].filter(Boolean);

if (!entries.length) {
  throw new Error("No signed updater bundles found. Run `npm run tauri build` with TAURI_SIGNING_PRIVATE_KEY set first.");
}

const platforms = Object.fromEntries(entries.map(({ key, value }) => [key, value]));
const manifest = {
  version,
  notes: process.env.RELEASE_NOTES ?? `PlanHub ${version}`,
  pub_date: new Date().toISOString(),
  platforms,
};

writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote ${outPath} for ${version} with platforms: ${Object.keys(platforms).join(", ")}`);
