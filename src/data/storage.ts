import type { Doc, DocMeta } from "@/core/types";

export const isTauri =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const LOCAL_KEY = "lucid-alternative:documents";

function readLocal(): Record<string, Doc> {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, Doc>;
  } catch (error) {
    console.warn("Failed to read local documents", error);
    return {};
  }
}

function writeLocal(docs: Record<string, Doc>): void {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(docs));
}

const localAdapter = {
  async list(): Promise<DocMeta[]> {
    return Object.values(readLocal())
      .map((doc) => ({ id: doc.id, title: doc.title, updatedAt: doc.updatedAt }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },
  async load(id: string): Promise<Doc | null> {
    return readLocal()[id] ?? null;
  },
  async save(doc: Doc): Promise<void> {
    const docs = readLocal();
    docs[doc.id] = doc;
    writeLocal(docs);
  },
  async remove(id: string): Promise<void> {
    const docs = readLocal();
    delete docs[id];
    writeLocal(docs);
  },
};

type SqlDatabase = import("@tauri-apps/plugin-sql").default;

let dbPromise: Promise<SqlDatabase> | null = null;

async function getDb(): Promise<SqlDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const { default: Database } = await import("@tauri-apps/plugin-sql");
      return Database.load("sqlite:lucid-alternative.db");
    })();
  }
  return dbPromise;
}

interface DocRow {
  id: string;
  title: string;
  content: string;
  updated_at: number;
}

const sqliteAdapter = {
  async list(): Promise<DocMeta[]> {
    const db = await getDb();
    const rows = await db.select<DocRow[]>(
      "SELECT id, title, content, updated_at FROM documents ORDER BY updated_at DESC",
    );
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      updatedAt: row.updated_at,
    }));
  },
  async load(id: string): Promise<Doc | null> {
    const db = await getDb();
    const rows = await db.select<DocRow[]>(
      "SELECT id, title, content, updated_at FROM documents WHERE id = $1",
      [id],
    );
    const row = rows[0];
    if (!row) return null;
    return JSON.parse(row.content) as Doc;
  },
  async save(doc: Doc): Promise<void> {
    const db = await getDb();
    await db.execute(
      `INSERT INTO documents (id, title, content, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title,
         content = excluded.content,
         updated_at = excluded.updated_at`,
      [doc.id, doc.title, JSON.stringify(doc), doc.createdAt, doc.updatedAt],
    );
  },
  async remove(id: string): Promise<void> {
    const db = await getDb();
    await db.execute("DELETE FROM documents WHERE id = $1", [id]);
  },
};

export interface StorageAdapter {
  list(): Promise<DocMeta[]>;
  load(id: string): Promise<Doc | null>;
  save(doc: Doc): Promise<void>;
  remove(id: string): Promise<void>;
}

export function getAdapter(): StorageAdapter {
  return isTauri ? sqliteAdapter : localAdapter;
}

export const storageKind = isTauri ? "SQLite" : "Browser storage";
