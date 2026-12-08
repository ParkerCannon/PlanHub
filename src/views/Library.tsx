import { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Clock,
  FilePlus2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { DocMeta } from "@/core/types";
import { UpdateButton } from "@/ui/UpdateButton";

interface Props {
  docs: DocMeta[];
  loading: boolean;
  onOpen: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void | Promise<void>;
}

function relativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

export function Library({
  docs,
  loading,
  onOpen,
  onCreate,
  onDelete,
  onRename,
}: Props) {
  const [query, setQuery] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const cancelRename = useRef(false);

  const startRename = (doc: DocMeta) => {
    cancelRename.current = false;
    setRenamingId(doc.id);
    setRenameValue(doc.title || "");
  };

  const commitRename = (doc: DocMeta, raw: string) => {
    if (cancelRename.current) {
      cancelRename.current = false;
      setRenamingId(null);
      return;
    }
    const next = raw.trim();
    setRenamingId(null);
    if (!next) {
      setRenameValue(doc.title || "");
      return;
    }
    if (next !== (doc.title || "")) void onRename(doc.id, next);
  };

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return docs;
    return docs.filter((doc) => doc.title.toLowerCase().includes(needle));
  }, [docs, query]);

  return (
    <div className="relative h-full w-full overflow-y-auto bg-[#0b0e14]">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
        style={{
          background:
            "radial-gradient(720px 280px at 18% -10%, rgba(94,234,212,0.12), transparent 70%), radial-gradient(620px 260px at 82% 0%, rgba(99,102,241,0.14), transparent 70%)",
        }}
      />

      <div className="relative mx-auto w-full max-w-5xl px-6 py-12 sm:px-10">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5eead4] text-[#062420] shadow-[0_8px_24px_rgba(94,234,212,0.28)]">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle cx="5" cy="12" r="2.6" fill="currentColor" />
                  <circle cx="19" cy="6" r="2.6" fill="currentColor" />
                  <circle cx="19" cy="18" r="2.6" fill="currentColor" />
                  <path
                    d="M7 11 17 7M7 13l10 4"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <span className="text-sm font-semibold tracking-wide text-[#e6eaf2]">
                PlanHub
              </span>
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-[#f1f5f9] sm:text-4xl">
              Think it through,
              <span className="text-[#5eead4]"> all in one place.</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#8b95a7]">
              A local-first workspace for mapping ideas, planning projects and
              turning messy thoughts into structure. Your boards never leave
              this device.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <UpdateButton />
            <button
              type="button"
              onClick={onCreate}
              className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-[#5eead4] px-5 text-sm font-semibold text-[#062420] shadow-[0_10px_30px_rgba(94,234,212,0.25)] transition-transform hover:-translate-y-0.5 hover:brightness-105"
            >
              <Plus size={17} strokeWidth={2.4} />
              New board
            </button>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-[#6f7b8d]">
            <ShieldCheck size={14} className="text-[#5eead4]" />
            Stored locally on this device
            <span className="text-[#3a4351]">·</span>
            {docs.length} {docs.length === 1 ? "board" : "boards"}
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6f7b8d]"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search boards…"
              spellCheck={false}
              className="h-9 w-full rounded-lg border border-[#232a36] bg-[#11151d] pl-9 pr-3 text-sm text-[#e6eaf2] outline-none placeholder:text-[#6f7b8d] focus:border-[#5eead4]/40"
            />
          </div>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-36 animate-pulse rounded-2xl border border-[#1c222c] bg-[#11151d]"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-8 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a3342] bg-[#0f131a]/60 px-6 py-16 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5eead4]/10 text-[#5eead4]">
              <FilePlus2 size={22} />
            </div>
            <h2 className="text-base font-medium text-[#e6eaf2]">
              {query ? "No matching boards" : "Your first board is one click away"}
            </h2>
            <p className="mt-1.5 max-w-sm text-sm text-[#8b95a7]">
              {query
                ? "Try a different search term."
                : "Start with a blank canvas, drop some stickies, and connect the dots."}
            </p>
            {!query ? (
              <button
                type="button"
                onClick={onCreate}
                className="mt-5 flex h-10 items-center gap-2 rounded-xl bg-[#5eead4] px-4 text-sm font-semibold text-[#062420] transition-transform hover:-translate-y-0.5"
              >
                <Plus size={16} strokeWidth={2.4} />
                Create a board
              </button>
            ) : null}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((doc) => (
              <div
                key={doc.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (renamingId === doc.id) return;
                  onOpen(doc.id);
                }}
                onKeyDown={(event) => {
                  if (renamingId === doc.id) return;
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onOpen(doc.id);
                  }
                }}
                className="group relative flex cursor-pointer flex-col justify-between rounded-2xl border border-[#1c222c] bg-[#11151d] p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#5eead4]/30 hover:bg-[#131924] focus:outline-none focus:ring-2 focus:ring-[#5eead4]/40"
              >
                <div className="mb-8">
                  {renamingId === doc.id ? (
                    <input
                      autoFocus
                      value={renameValue}
                      spellCheck={false}
                      aria-label="Board name"
                      placeholder="Untitled board"
                      onClick={(event) => event.stopPropagation()}
                      onMouseDown={(event) => event.stopPropagation()}
                      onChange={(event) => setRenameValue(event.target.value)}
                      onBlur={(event) => commitRename(doc, event.currentTarget.value)}
                      onKeyDown={(event) => {
                        event.stopPropagation();
                        if (event.key === "Enter") {
                          event.preventDefault();
                          event.currentTarget.blur();
                        }
                        if (event.key === "Escape") {
                          event.preventDefault();
                          cancelRename.current = true;
                          event.currentTarget.blur();
                        }
                      }}
                      className="h-8 w-full rounded-lg border border-[#5eead4]/40 bg-[#0e1219] px-2 pr-16 text-sm font-medium text-[#e6eaf2] outline-none placeholder:text-[#6f7b8d]"
                    />
                  ) : (
                    <h3
                      onDoubleClick={(event) => {
                        event.stopPropagation();
                        startRename(doc);
                      }}
                      title="Double-click to rename"
                      className="line-clamp-2 pr-16 text-sm font-medium text-[#e6eaf2]"
                    >
                      {doc.title || "Untitled board"}
                    </h3>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[11px] text-[#6f7b8d]">
                    <Clock size={12} />
                    {relativeTime(doc.updatedAt)}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] font-medium text-[#5eead4] opacity-0 transition-opacity group-hover:opacity-100">
                    Open
                    <ArrowRight size={12} />
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    startRename(doc);
                  }}
                  title="Rename board"
                  aria-label={`Rename ${doc.title || "Untitled board"}`}
                  className="absolute right-10 top-3 flex h-7 w-7 items-center justify-center rounded-lg text-[#6f7b8d] opacity-0 transition-all hover:bg-[#5eead4]/10 hover:text-[#5eead4] group-hover:opacity-100"
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onDelete(doc.id);
                  }}
                  title="Delete board"
                  className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-lg text-[#6f7b8d] opacity-0 transition-all hover:bg-[#fb7185]/10 hover:text-[#fb7185] group-hover:opacity-100"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
