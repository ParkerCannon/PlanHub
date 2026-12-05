# Lucid Alternative

**A local-first thinking workspace: one canvas, one model, many views.**

Lucid Alternative is a desktop app that aims to unify the best parts of
Lucidchart, Lucidspark and airfocus into a single, simple workspace for mapping
ideas, planning projects and turning messy thoughts into structure. It runs
entirely on your machine — no accounts, no sync, no cloud required.

> Status: **Phase 0 — Foundations.** The unified canvas core is working. The
> roadmap below describes what comes next.

---

## Why

Most thinking tools force you to choose a shape for your thoughts before you
have them: a flowchart, a whiteboard, a table, a roadmap. Lucid Alternative
starts from one idea — **a single document is a graph of typed objects** — and
lets you look at that graph through whichever view helps right now: canvas,
outline, mind map, board, table, timeline, diagram.

## What works today

- Infinite, pannable, zoomable canvas with a dot grid
- Rectangles, ellipses, diamonds, sticky notes and free text
- Direct manipulation: drag, multi-select (shift-click or marquee), resize
- Connectors between elements with arrowheads and optional labels
- Rich color palettes for shapes, notes, text and lines
- Text editing directly on the canvas (double-click)
- Full undo/redo history with keyboard shortcuts
- Duplicate, delete, nudge, bring-to-front / send-to-back
- Board library with search, creation and deletion
- Autosave with a visible save status, plus manual save
- Local persistence through SQLite in the desktop app and an automatic
  `localStorage` fallback in the browser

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

### Prerequisites

- **Node.js 20+** and npm
- **Rust** (stable) with the Tauri v2 system dependencies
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

## Keyboard shortcuts

| Action              | Shortcut                         |
| ------------------- | -------------------------------- |
| Select tool         | `V`                              |
| Pan tool            | `H` (or hold `Space`)            |
| Rectangle           | `R`                              |
| Ellipse             | `O`                              |
| Diamond             | `D`                              |
| Sticky note         | `S`                              |
| Text                | `T`                              |
| Connector           | `C`                              |
| Duplicate           | `Ctrl/Cmd + D`                   |
| Delete              | `Delete` / `Backspace`           |
| Nudge               | Arrow keys (`Shift` for 10px)    |
| Undo / Redo         | `Ctrl/Cmd + Z` / `Ctrl/Cmd + Y`  |
| Select all          | `Ctrl/Cmd + A`                   |
| Save now            | `Ctrl/Cmd + S`                   |
| Cancel / deselect   | `Escape`                         |

Zoom with `Ctrl/Cmd + scroll` (or trackpad pinch) and pan with scroll,
`Space`-drag or the middle mouse button.

## Data & privacy

- Boards are **stored only on your device**.
- In the desktop app they live in a SQLite database managed by the Tauri app.
- In the browser they are kept in `localStorage`.
- Documents are serialized as versioned JSON and validated with Zod on load.
- There is no account system, telemetry or network sync.

## Project structure

```text
src/
  canvas/     Konva rendering, selection, text overlay
  core/       Domain model, geometry, schema, palette, factories
  data/       Storage adapters (SQLite / localStorage) and repository
  state/      Zustand editor store, history, autosave
  ui/         Toolbar, top bar, inspector
  views/      Library and Editor screens
src-tauri/    Rust shell, SQLite migrations, Tauri config and icons
```

## Roadmap

1. **Foundations** — model, persistence, canvas core *(current)*
2. **Thinking & brainstorming** — mind maps, outlines, clustering, quick capture
3. **Planning structure** — boards, tables, timelines, fields and records
4. **Diagramming depth** — richer shapes, routing, grouping, alignment
5. **Knowledge & I/O** — import/export (JSON, SVG, PNG, Markdown, CSV, Miro)
6. **AI & polish** — optional local (Ollama) or cloud-assisted thinking

Collaboration and cloud sync are intentionally **out of scope** — this is a
personal, local-first tool.
