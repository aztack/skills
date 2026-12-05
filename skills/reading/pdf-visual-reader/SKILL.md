---
name: pdf-visual-reader
description: Create a single-file, offline HTML “progressive cognitive map” from a PDF book or long document, using page-cited evidence, confidence-scored nodes and relationships, stable stage inheritance, an audit drawer, and an exportable question board. Use for deep-reading visualizations or interactive reading artifacts from PDFs, not for ordinary text summaries.
---

# PDF Visual Reader

Turn a PDF into a directly openable HTML artifact that shows how a reader’s understanding grows:

1. Find the book’s problem domain and central black box.
2. Open the black box into mechanisms.
3. Reveal boundaries, counterexamples, and belief revisions.
4. Close with evidence and honest critique.

The artifact is not a chapter-by-chapter mind map. It is an argument map built from the book’s concepts, mechanisms, limits, examples, and unresolved tensions.

## Mode Choice

At the start, follow this default and let the user know the alternative:

> 默认生成完整版（不设阶段数与节点数硬上限，按全书结构与可读性展开）；也可以要求紧凑版（4 个阶段、14–24 个节点）。

If the user explicitly asks for the compact version, keep strictly to 4 stages and 14–24 nodes without dropping any of the four narrative movements. Otherwise, proceed in complete mode.

## Before Building

Read [references/visualization-spec.md](references/visualization-spec.md) completely before writing HTML, CSS, SVG, or JavaScript. That file is the editable source of truth for visual design and interaction behavior.

Do not duplicate its palette, dimensions, animations, drawer fields, or question-board format in this file. Update the reference when iterating on presentation.

## Reading Workflow

### 1. Verify the source

- Resolve the actual PDF path; confirm metadata, page count, and text extractability.
- Extract the table of contents, preface, introduction, conclusion, and key figures before modeling the book.
- Establish the offset between printed page numbers and PDF pages. Cite as `Chapter · P.<printed> (PDF P.<pdf>)` when they differ.
- Read the requested scope rather than inferring the argument from the TOC alone.

If text extraction fails, inspect page images or use OCR only for the needed evidence. State the limitation instead of inventing content.

### 2. Build the cognitive model

- Identify the old paradigm, the book’s central abstraction or method, the ultimate promise, and at least one explicit unresolved black box.
- Cluster material by causal or conceptual lineage, not chapter order.
- Preserve four narrative movements by default:
  - book eye and problem domain;
  - mechanism expansion;
  - boundary revisions;
  - evidence and critique.
- **Complete mode (default)**: stage count is not fixed and node count is not capped. Split a movement into multiple stages when the book is long or has distinct technical layers, using as many nodes as the scope needs while keeping the map readable.
- **Compact mode (optional)**: keep strictly to 4 stages and 14–24 nodes by consolidating secondary examples into the audit drawer without losing any of the four narrative movements.
- Keep top-level anchors stable across stages. Later stages must grow from earlier nodes in place; do not rebuild the graph after every stage.

Typical compact books may fit in 4–5 stages; technical books with several independent layers may need 6–8 or more. The correct number is the smallest number that preserves the argument’s turns.

### 3. Read for evidence, not paraphrase

For every node and relationship:

- Capture a short verbatim quote and its printed/PDF page location.
- Do not fabricate quotes, page numbers, claims, or chapter references.
- Mark author-implicit reasoning or your own inference as `infer: true`; say explicitly that the book does not state it.
- Score confidence twice in one 0–100 value:
  - how well the source supports the claim;
  - how completely you have read and reconciled the relevant passages.
- High confidence requires an explicit definition plus a sound argument, data, or reproducible demonstration.
- Mid confidence covers cross-chapter synthesis, a single anecdote, or a mechanism not yet opened.
- Low confidence covers unresolved black boxes, unsupported leaps, unclear boundaries, or operational gaps.

When a later stage materially resolves an earlier question, preserve the old score and show the trajectory, such as `35% → 88%`.

### 4. Build the HTML

- Produce one `.html` file with inline CSS, SVG, and JavaScript.
- Do not use external CDNs, web fonts, images, scripts, or network requests.
- Follow the page structure, SVG geometry, card/box/edge styling, animation inheritance rules, audit drawer, and question board in the visual specification.
- Keep the graph free of node overlaps, label-on-card collisions, clipped text, and out-of-canvas labels.
- Write in the user’s language. For Chinese requests, use direct Chinese prose rather than translated-sounding or AI-style language.

### 5. Validate before delivery

Use a real browser when available:

1. Open `?stage=1&anim=0`, then every stage sequentially. Take screenshots at desktop sizes including at least one smaller and one larger viewport.
2. Run geometry checks for node overlap, node/label intersection, label/label intersection, text clipping, and canvas overflow.
3. Verify unchanged nodes keep identical coordinates and do not animate between stages.
4. Exercise stage navigation (progress bar and prev/next buttons), filters, label focus, UI font-size scaling, canvas 14px readability, wheel zoom, zoom lock, no zoom-out when clicking nodes or opening/resizing drawers, auto-collapsing legend `(?)`, horizontal drawer resizing, drag, node/edge drawers, per-node/edge comments with ochre count badges, copy fallback, question-board add/remove/dedupe, and Markdown export.
5. Verify the page has no scrollbars, external requests, console errors, `TODO`s, or fabricated citations.
6. Deliver only the final HTML unless the user asks for screenshots or test artifacts.

## Content Standards

- Do not reduce the book to “Chapter 1 → Chapter 2 → …”.
- Do not treat “runs successfully” as proof that a claim is generally true.
- Separate the author’s explicit claims from your critical reading.
- Show the strongest case for the book before showing where it fails.
- Include representative cases, then expose methodological weaknesses, era-specific assumptions, missing operational evidence, and internal tensions.
- Keep the graph readable: merge related low-level commands or examples into one concept node, then put the detail in the audit drawer.
- Use plain language for explanations; use the book’s technical terms only where precision requires them.

## Deliverable

The primary answer is a linked single-file HTML artifact. Complete mode is the default and expands stage and node counts with the source; compact mode (4 stages, 14–24 nodes) is optional when requested and consolidates aggressively without losing any of the four narrative movements.
