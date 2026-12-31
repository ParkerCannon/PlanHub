# PlanHub

**A local-first thinking workspace: one canvas, one model, many views.**

PlanHub is a desktop app that aims to unify the best parts of
Lucidchart, Lucidspark and airfocus into a single, simple workspace for mapping
ideas, planning projects and turning messy thoughts into structure. It runs
entirely on your machine — no accounts, no sync, no cloud required.

> Status: **Phase 2 — Thinking & brainstorming.** The unified canvas core is
> working, the same objects are editable as an outline and a mind map, and an
> infinite whiteboard is available for freehand annotations. The roadmap below
> describes what comes next.

---

## Why

Most thinking tools force you to choose a shape for your thoughts before you
have them: a flowchart, a whiteboard, a table, a roadmap. PlanHub
starts from one idea — **a single document is a graph of typed objects** — and
lets you look at that graph through whichever view helps right now: canvas,
outline, mind map, board, table, timeline, diagram.

## What works today

**Canvas**

- Infinite, pannable, zoomable canvas with a dot grid
- Rectangles, ellipses, diamonds, sticky notes, free text and frames
- A frame tool (`F`) for drawing container regions directly on the canvas
- Direct manipulation: drag, multi-select (shift-click or marquee), resize
- Connectors between elements with arrowheads and optional labels
- Rich color palettes for shapes, notes, text and lines
- Edit any text in place: double-click, or select and press `Enter` / `F2`;
  connector labels open the same way, and `Escape` reverts an edit
- Sticky-note and shape text is centered by default; while editing, the canvas
  text is hidden so only one centered editor is visible
- Grouping (move/select together) and one-key framing of a selection
- Full undo/redo history with keyboard shortcuts
- Duplicate, delete, nudge, bring-to-front / send-to-back

**Thinking & structure**

- **Outline panel** — a keyboard-first tree editor: `Enter` for siblings,
  `Tab` / `Shift+Tab` to demote/promote, `Alt+↑/↓` to reorder, `F2` to rename.
  It docks as a collapsible side panel inside the mind-map view, so you can
  rearrange the tree while the map stays visible.
- **Mind map view** — a computed right-facing tree with pan/zoom/fit, per-branch
  focus, collapse, and inline editing. Choose sticky, rectangle, ellipse,
  diamond or text topics, and add as many children as you need to any parent.
  Layout is derived, never persisted, so canvas positions stay untouched.
  Navigate with a back-to-canvas button, clickable breadcrumbs, an all-topics
  reset and a jump-to selector; toggle the outline panel from the same header.
  Drag on empty space to box-select topics (`Shift` adds to the selection),
  click empty space to deselect, and press `Delete` / `Backspace` to remove the
  selected topics. Hold `Space` or use the middle mouse button to pan. The
  inspector follows the active view: canvas geometry and z-order controls stay
  on the canvas, while the mind map exposes topic text, focus, duplicate and
  delete.
- **Quick capture** (`N`) — dump one idea per line and drop them onto the canvas
  as sticky notes in one gesture.
- **Frames** and **groups** for spatial organization.
- **Tags** and long-form **notes** on any object, editable in the inspector.
  For sticky notes, the notes field edits the text shown on the sticky directly.
- One object model: a topic is the same element on the canvas, in the outline
  and in the mind map. Canvas-only elements can join the tree at any time.
- **Whiteboard view** (`4`) — a blank, infinite drawing board dedicated to
  annotations. Draw smooth pen and translucent highlighter strokes with color
  and thickness presets; erase whole strokes with one swipe; box-select and
  move marks; edit ink color, thickness and opacity in the inspector. Whiteboard
  marks are strictly separate: they never appear on the canvas, in the outline
  or in the mind map. The whiteboard has its own saved pan/zoom camera, and
  `Space`-drag, middle-mouse drag or `H` pans while scroll pans and
  `Ctrl/Cmd + scroll` zooms around the cursor.

**App**

- Board library with search, creation, deletion and inline rename
- One-click automatic download, signature verification and installation of the
  latest desktop release (browser preview opens the releases page instead)
- JSON import/export with native file dialogs in the desktop app and a
  download/file-picker fallback in the browser
- **Export PNG** — render the active view to a `.png` with the floating button:
  the whole canvas, the whole mind map (every branch and connector), or all
  whiteboard marks — not just what is currently on screen
- Autosave with a visible save status, plus manual save
- Local persistence through SQLite in the desktop app and an automatic
  `localStorage` fallback in the browser
- Versioned, validated documents with forward-only schema migration

## Tech stack

| Layer          | Choice                                          |
| -------------- | ----------------------------------------------- |
| Shell          | Tauri v2 (Rust)                                 |
| UI             | React 19 + TypeScript + Vite                    |
| Canvas         | Konva / react-konva                             |
| State          | Zustand + Immer (patch-based undo/redo)         |
| Persistence    | SQLite via `@tauri-apps/plugin-sql`             |
| Validation     | Zod                                             |
| Styling        | Tailwind CSS v4 + lucide-react                  |

## Getting started

### Quick start (no terminal needed)

- **Windows:** double-click **`Start PlanHub.cmd`**.
- **macOS / Linux:** run `./Start PlanHub.sh`.

The launcher checks for Node.js, installs the npm dependencies the first time
(and again whenever `package-lock.json` changes), then starts the desktop app.
If Rust is not installed it falls back to the browser preview. Pass `--browser`
to force the browser preview, or `--install-only` to only set up dependencies.

### Prerequisites

- **Node.js 20+** and npm (required for every launch)
- **Rust** (stable) with the Tauri v2 system dependencies (desktop app only)
- **Windows:** WebView2 (preinstalled on current Windows 10/11) and the
  Microsoft C++ Build Tools for the Rust toolchain

### Install

```bash
npm install
```

### Run in the browser (fast UI iteration)

```bash
npm run dev
```

This serves the app at <http://localhost:1420> and uses `localStorage` for
persistence.

### Run as a desktop app

```bash
npm run tauri dev
```

This launches the Tauri shell and stores boards in a local SQLite database.

### Production build

```bash
npm run build          # typecheck + web bundle
npm run tauri build    # native installer/bundle
```

### Updates

Press **Check for updates** in the board library. In the desktop app it checks
the signed `latest.json` feed on the newest GitHub release and, when a newer
version exists, **automatically downloads, verifies and installs it**, then
restarts PlanHub — showing download progress while it runs. Nothing is
downloaded or installed unless you press the button, and PlanHub still works
fully offline. In the browser preview (which cannot install native binaries),
the button checks GitHub releases and opens the download page instead.

### Publishing an auto-installable release

1. Generate a minisign keypair once with
   `npm run tauri signer generate -- -w ~/.tauri/planhub.key` and keep the
   private key and password safe (also store them as the
   `TAURI_SIGNING_PRIVATE_KEY` / `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` GitHub
   secrets). **Never commit the private key.**
2. Commit the generated public key under `plugins.updater.pubkey` in
   `src-tauri/tauri.conf.json`.
3. Build with the signing key:
   `TAURI_SIGNING_PRIVATE_KEY=... TAURI_SIGNING_PRIVATE_KEY_PASSWORD=... npm run tauri build`.
4. Generate the feed with `node scripts/release-manifest.mjs latest.json` and
   upload `latest.json` together with the signed installers to the GitHub
   release matching the package version.

The updater verifies each installer's minisign signature against the public
key baked into the app before installing anything.

## Keyboard shortcuts

### Views & capture

| Action              | Shortcut        |
| ------------------- | --------------- |
| Canvas view         | `1`             |
| Toggle outline panel| `2`             |
| Mind map view       | `3`             |
| Whiteboard view     | `4`             |
| Quick capture       | `N`             |
| Frame selection     | `Ctrl/Cmd + G`  |
| Group selection     | `Ctrl/Cmd + Shift + G` |

The outline panel docks on the left of the mind map; `2` or the toolbar Outline
button opens the mind map with the panel visible (or toggles it if you are
already there), and its close button collapses it. In the outline, use `Enter`
for a sibling, `Tab` / `Shift+Tab` to demote/promote, `Alt+↑/↓` to reorder, `F2`
to rename and `Delete` to remove. In the mind map, double-click a card to rename,
pick the shape for new topics in the path bar, and use the per-card controls to
add a child, collapse a branch or focus it. The mind-map header also has a
back-to-canvas button, clickable breadcrumbs, an all-topics reset and a jump-to
selector.

### Canvas tools

| Action              | Shortcut                         |
| ------------------- | -------------------------------- |
| Select tool         | `V`                              |
| Pan tool            | `H` (or hold `Space`)            |
| Rectangle           | `R`                              |
| Ellipse             | `O`                              |
| Diamond             | `D`                              |
| Frame               | `F`                              |
| Sticky note         | `S`                              |
| Text                | `T`                              |
| Connector           | `C`                              |
| Edit text           | `Enter` / `F2` (or double-click) |
| Edit connector label| `Enter` / `F2` on a selected line |
| Duplicate           | `Ctrl/Cmd + D`                   |
| Delete              | `Delete` / `Backspace`           |
| Nudge               | Arrow keys (`Shift` for 10px)    |
| Undo / Redo         | `Ctrl/Cmd + Z` / `Ctrl/Cmd + Y`  |
| Select all          | `Ctrl/Cmd + A`                   |
| Save now            | `Ctrl/Cmd + S`                   |
| Cancel edit         | `Escape` (reverts the edit)      |
| Deselect            | `Escape`                         |

Zoom with `Ctrl/Cmd + scroll` (or trackpad pinch) and pan with scroll,
`Space`-drag or the middle mouse button.

### Whiteboard tools

| Action              | Shortcut              |
| ------------------- | --------------------- |
| Pen                 | `P` (or `B`)          |
| Highlighter         | `M`                   |
| Whole-stroke eraser | `E`                   |
| Select / lasso      | `V`                   |
| Pan                 | `H` (or hold `Space`) |
| Fit to marks        | Toolbar fit button    |
| Delete selected     | `Delete` / `Backspace`|
| Nudge selected      | Arrow keys            |
| Undo / Redo         | `Ctrl/Cmd + Z` / `Ctrl/Cmd + Y` |

Choose ink color and thickness in the left whiteboard dock; selected strokes
can also have their color, thickness and opacity changed in the inspector. Each
stroke or eraser swipe is one undo step. Pan with scroll, `Space`-drag,
middle-mouse drag or the Pan tool; zoom with `Ctrl/Cmd + scroll` or the top bar
zoom controls (the whiteboard camera is saved separately from the canvas).

## Data & privacy

- Boards are **stored only on your device**.
- In the desktop app they live in a SQLite database managed by the Tauri app.
- In the browser they are kept in `localStorage`.
- Documents are serialized as versioned JSON and validated with Zod on load.
- Older documents are migrated forward automatically when the schema changes.
- You can export any board to a `.planhub.json` file and import it back later.
- There is no account system, telemetry or network sync.

## Testing

```bash
npm run typecheck   # TypeScript
npm test            # Vitest unit tests (schema, hierarchy, mind-map layout)
npm run build       # typecheck + production web bundle
```

CI runs the same checks plus `cargo check` on every push and pull request.

## Project structure

```text
src/
  canvas/     Konva rendering, selection, frames, text overlay
  core/       Domain model, schema+migration, hierarchy, mind-map layout
  data/       Storage adapters (SQLite / localStorage), repository, transfer
  mindmap/    Whole-mind-map PNG export
  state/      Zustand editor store, history, autosave
  ui/         Toolbar, top bar, inspector, quick capture
  views/      Library, Editor, Outline and Mind map views
  whiteboard/ Infinite annotation stage, toolbar, stroke geometry, PNG export
scripts/      Launcher that installs dependencies and starts the app
src-tauri/    Rust shell, SQLite migrations, Tauri config and icons
Start PlanHub.cmd / .sh   One-click launchers for Windows and macOS/Linux
```

## Roadmap

1. **Foundations** — model, persistence, canvas core *(done)*
2. **Thinking & brainstorming** — outlines, mind maps, frames, grouping, quick
   capture, tags and notes *(current)*
3. **Planning structure** — boards, tables, timelines, fields and records
4. **Diagramming depth** — richer shapes, routing, alignment, and templates
5. **Knowledge & I/O** — import/export (SVG, PNG, Markdown, CSV, Miro)
6. **AI & polish** — optional local (Ollama) or cloud-assisted thinking

Collaboration and cloud sync are intentionally **out of scope** — this is a
personal, local-first tool.
