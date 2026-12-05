import { safeParseDoc } from "@/core/schema";
import type { Doc } from "@/core/types";
import { isTauri } from "@/data/storage";

function fileStem(title: string): string {
  const stem = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return stem || "planhub-board";
}

export function boardFileName(title: string): string {
  return `${fileStem(title)}.planhub.json`;
}

export function serializeDoc(doc: Doc): string {
  return JSON.stringify(doc, null, 2);
}

function browserDownload(filename: string, text: string): void {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportDocument(doc: Doc): Promise<void> {
  const text = serializeDoc(doc);
  const filename = boardFileName(doc.title);

  if (isTauri) {
    const [{ save }, { writeTextFile }] = await Promise.all([
      import("@tauri-apps/plugin-dialog"),
      import("@tauri-apps/plugin-fs"),
    ]);
    const path = await save({
      defaultPath: filename,
      filters: [{ name: "PlanHub board", extensions: ["json"] }],
    });
    if (!path) return;
    await writeTextFile(path, text);
    return;
  }

  browserDownload(filename, text);
}

function pickBrowserFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () =>
        reject(reader.error ?? new Error("Could not read that file."));
      reader.readAsText(file);
    };
    input.click();
  });
}

export async function importDocument(): Promise<Doc | null> {
  let text: string | null = null;

  if (isTauri) {
    const [{ open }, { readTextFile }] = await Promise.all([
      import("@tauri-apps/plugin-dialog"),
      import("@tauri-apps/plugin-fs"),
    ]);
    const path = await open({
      multiple: false,
      filters: [{ name: "PlanHub board", extensions: ["json"] }],
    });
    if (!path || Array.isArray(path)) return null;
    text = await readTextFile(path);
  } else {
    text = await pickBrowserFile();
  }

  if (text === null) return null;

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("That file is not valid JSON.");
  }

  const parsed = safeParseDoc(raw);
  if (!parsed.success) {
    throw new Error(`Could not read that board: ${parsed.error}`);
  }
  return parsed.doc;
}
