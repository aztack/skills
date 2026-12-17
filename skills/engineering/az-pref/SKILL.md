---
name: az-pref
description: Personal product, UI/UX, interaction, and workflow defaults for aztack. Apply when designing, building, or refining desktop apps, VS Code or browser extensions, interactive search/list/canvas UIs, AI-assisted features, or during iterative coding and verification. Explicit project specs or user instructions always override these defaults.
tags: [preferences, ux, keyboard, macos, workflow]
---

# aztack Personal Defaults (`az-pref`)

Default product, interaction, and engineering preferences distilled from aztack's projects.

## Precedence & Scope

- Apply only to components relevant to the current task; do not invent unrequested features to check off items below.
- Explicit user prompts and repository-specific `AGENTS.md` / specs always override these defaults.

## 1. Keyboard & Input Ergonomics (macOS-first)

- **Auto-focus inputs**: Opening a launcher, search modal, palette, or switching into a sub-search mode must immediately focus the text input.
- **List navigation**: Every navigable list, picker, launcher, or menu must support `Ctrl+N` / `Ctrl+P` identically to `↓` / `↑` (including key repeat and wrap-around where appropriate).
- **Native macOS text editing**: Custom inputs and REPLs must preserve `Opt+Backspace` (delete word), `Cmd+A` (select all with direct replace/delete), and standard macOS caret movement.
- **Shortcut conventions**:
  - `Cmd+K`: command/action menu or quick search palette
  - `Cmd+,`: settings
  - `Cmd+F`: in-view symbol/content search
  - `Cmd+Enter`: secondary open action (e.g., reveal in Finder / open containing directory)
  - `Cmd+Click`: primary jump (e.g., jump to definition)
  - `Opt/Alt+Click`: alternate action (e.g., open in new tab, copy raw prompt)
- **Never hijack system shortcuts**: Switcher overlays and global hotkey hooks must pass through unrelated system combos (such as screenshot shortcuts like `Cmd+Shift+Opt+5`).

## 2. Mouse & Canvas Interactions

- **Scroll wheel & side buttons**: Where switching groups/history or scrolling items makes sense, support mouse wheel and `MOUSE4` / `MOUSE5` with configurable behavior and direction (default `MOUSE4` = back/previous, `MOUSE5` = forward/next).
- **Diagram & infinite canvas**:
  - Mouse wheel zooms rather than scrolling vertically.
  - Allow free panning so any node/diagram can be dragged to viewport center.
  - Dragging the canvas must not accidentally clear an active node/edge highlight; distinguish click from pan.
  - Support locking nodes against accidental drag and quick hide (`×`) on cards/groups.

## 3. Search, Filtering & Batch Operations

- **Pinyin search as a shared primitive**: For any search box or picker that handles Chinese text, support full pinyin, pinyin initials, and substring matching with hit highlighting. Put the pinyin engine in a shared core layer so all views/plugins reuse it.
- **High-leverage filtering & batch actions**: Support fuzzy/regex filters, category/type toggles, noise filters (e.g., hide `_` private symbols, exclude background/tray apps, hierarchical exclude rules), and multi-select (discrete mouse click + keyboard range) with batch operations.

## 4. UI Density, Polish & Non-Disruptive Flows

- **High information density**: Prefer compact list row heights, single-row toolbars over stacked bars, tight detail panels, and icon-only action buttons with native `title` tooltips to save space.
- **Zero visual jitter**: Keep layout dimensions stable across hover, filter updates, and tab switches; clip rounded overlay/toast corners cleanly; cap badge widths on large unread counts; add configurable hover delay for screen-edge drawers.
- **Never break flow**:
  - In-place actions (pin, unpin, delete) must not dismiss the active popup/panel.
  - Auto-generate default names for snapshots/items instead of closing a window to prompt for a name.
  - Reuse existing editor tabs/splits when jumping from a viewer to source code; open a new tab only on `Opt/Alt+Click`.
  - Runtime logs, diagnostics, and toast text must be selectable or one-click copyable.
- **Theming & language**: Support Dark/Light modes following host/system theme plus manual override. Default OSS READMEs, commit messages, and AI-generated labels to clean English unless Chinese is requested.

## 5. Performance & Diagnostics

- **Instant-open via SWR**: For network- or IPC-backed lists, render cached items immediately (no blocking short TTL), fetch updates in the background, diff-update only on changes, and include a manual force-refresh button.
- **Keep hot paths warm**: Avoid cold-starting heavy scripts or parsers on every hotkey trigger; prefer resident runtimes or native/WASM parsers with visible progress on large inputs.
- **Actionable diagnostics**: Expose clear errors, timing/profiling hooks, and one-click copyable diagnostic output for troubleshooting or handing off to an AI.

## 6. Extensibility & AI-Native Integration

- **Configurable & portable**: Expose sensible settings rather than hardcoding opinionated behavior; persist user config across reloads/reinstalls; use relative paths and hierarchical project config files where portable sharing matters.
- **Dual-channel AI pattern** (for tools that invoke AI):
  1. Support **local Agent CLI** invocation first (configurable command + env prefix such as `codex exec`, plus configurable timeout), alongside or ahead of raw `baseUrl` / `apiKey`.
  2. Always provide a **one-click “Copy full prompt”** fallback (and paste-back import) for manual runs with any external model.
  3. Support optional injection of the closest project `AGENTS.md` / `README.md` into AI prompts.

## 7. Engineering & Collaboration Workflow

- **Design before large builds**: For architectural changes or non-trivial tradeoffs, present a concise proposal (scope, tradeoffs, phasing) first. When comparing two uncertain approaches, consider a reversible toggle designed for easy removal of the discarded path.
- **Guard against regressions on refactors**: Before rewriting an existing UI host or core module, explicitly preserve existing user-facing capabilities (multi-select, window drag/maximize, shortcuts, focus, config persistence).
- **Lightweight verification during rapid iteration**: For desktop/UI/extension work, run build/typecheck/unit checks and skip heavy browser/CUA screenshot loops or full release packaging unless explicitly requested—let the user run quick manual UI checks.
- **Repo hygiene**: Always use repository-local Git identity (never alter global Git/npm config); keep READMEs concise and free of chat/dev history; keep docs and skills aligned after feature changes.
