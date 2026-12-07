import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { createDocument } from "@/core/doc";
import type { DocMeta } from "@/core/types";
import {
  deleteDocument,
  listDocuments,
  loadDocument,
  renameDocument,
  saveDocument,
} from "@/data/repository";
import { useEditorStore } from "@/state/editorStore";
import { Editor } from "@/views/Editor";
import { Library } from "@/views/Library";

type Screen = "library" | "editor";

export default function App() {
  const [screen, setScreen] = useState<Screen>("library");
  const [docs, setDocs] = useState<DocMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const list = await listDocuments();
      setDocs(list);
      setError(null);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Failed to read saved boards.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const openBoard = useCallback(
    async (id: string) => {
      try {
        const doc = await loadDocument(id);
        if (!doc) {
          setError("Could not open this board. It may be corrupted.");
          void refresh();
          return;
        }
        useEditorStore.getState().openDoc(doc);
        setScreen("editor");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Failed to open board.");
      }
    },
    [refresh],
  );

  const createBoard = useCallback(async () => {
    try {
      const doc = createDocument();
      await saveDocument(doc);
      useEditorStore.getState().openDoc(doc);
      setScreen("editor");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Failed to create board.",
      );
    }
  }, []);

  const removeBoard = useCallback(
    async (id: string) => {
      const confirmed = window.confirm(
        "Delete this board? This cannot be undone.",
      );
      if (!confirmed) return;
      try {
        await deleteDocument(id);
        await refresh();
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : "Failed to delete board.",
        );
      }
    },
    [refresh],
  );

  const renameBoard = useCallback(
    async (id: string, title: string) => {
      try {
        await renameDocument(id, title);
        await refresh();
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : "Failed to rename board.",
        );
      }
    },
    [refresh],
  );

  const exitEditor = useCallback(async () => {
    const state = useEditorStore.getState();
    const doc = state.doc;
    if (doc) {
      try {
        await saveDocument(doc);
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : "Failed to save board.",
        );
      }
    }
    state.closeDoc();
    setScreen("library");
    await refresh();
  }, [refresh]);

  return (
    <div className="h-full w-full bg-[#0b0e14] text-[#e6eaf2]">
      {screen === "library" ? (
        <Library
          docs={docs}
          loading={loading}
          onOpen={openBoard}
          onCreate={createBoard}
          onDelete={removeBoard}
          onRename={renameBoard}
        />
      ) : (
        <Editor onExit={exitEditor} onError={setError} />
      )}

      {error ? (
        <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-[#fb7185]/30 bg-[#1a1114] px-4 py-2.5 text-xs text-[#fecdd3] shadow-2xl">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-[#fb7185] hover:text-white"
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
