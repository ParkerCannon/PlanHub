/**
 * Tracks the canvas text editor that is currently open.
 *
 * The overlay keeps the draft in local state, so if selection changes unmount
 * the textarea before its blur handler runs, the typed text is lost. Store
 * actions that end an edit call `commitActiveTextEdit()` first so the draft is
 * committed instead of discarded.
 */
type Commit = () => void;

let activeCommit: Commit | null = null;

export function registerActiveTextEdit(commit: Commit | null): void {
  activeCommit = commit;
}

/** Commit the open text editor, if any. Safe to call from anywhere. */
export function commitActiveTextEdit(): void {
  const commit = activeCommit;
  if (!commit) return;
  // Clear first so the commit handler cannot re-enter this function.
  activeCommit = null;
  commit();
}
