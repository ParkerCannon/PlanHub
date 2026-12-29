import { isTauri } from "@/data/storage";

function imageStem(title: string): string {
  const stem = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return stem || "planhub-canvas";
}

export function pngFileName(title: string, suffix = ""): string {
  const tail = suffix ? `-${suffix}` : "";
  return `${imageStem(title)}${tail}.png`;
}

function browserDownloadPng(filename: string, dataUrl: string): void {
  const anchor = document.createElement("a");
  anchor.href = dataUrl;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function dataUrlBytes(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(",");
  const base64 = comma === -1 ? dataUrl : dataUrl.slice(comma + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/** Save a PNG data URL, using a native save dialog inside the desktop app. */
export async function savePngDataUrl(
  dataUrl: string,
  title: string,
  suffix = "",
): Promise<string | null> {
  const filename = pngFileName(title, suffix);

  if (isTauri) {
    const [{ save }, { writeFile }] = await Promise.all([
      import("@tauri-apps/plugin-dialog"),
      import("@tauri-apps/plugin-fs"),
    ]);
    const path = await save({
      defaultPath: filename,
      filters: [{ name: "PNG image", extensions: ["png"] }],
    });
    if (!path) return null;
    await writeFile(path, dataUrlBytes(dataUrl));
    return path;
  }

  browserDownloadPng(filename, dataUrl);
  return filename;
}
