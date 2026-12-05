import { safeParseDoc } from "@/core/schema";
import type { Doc, DocMeta } from "@/core/types";
import { getAdapter } from "@/data/storage";

export async function listDocuments(): Promise<DocMeta[]> {
  return getAdapter().list();
}

export async function loadDocument(id: string): Promise<Doc | null> {
  const raw = await getAdapter().load(id);
  if (!raw) return null;
  const parsed = safeParseDoc(raw);
  if (!parsed.success) {
    console.error("Document failed schema validation", parsed.error);
    return null;
  }
  return parsed.doc;
}

export async function saveDocument(doc: Doc): Promise<void> {
  await getAdapter().save(doc);
}

export async function deleteDocument(id: string): Promise<void> {
  await getAdapter().remove(id);
}
