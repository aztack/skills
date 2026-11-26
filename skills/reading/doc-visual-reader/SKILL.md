---
name: doc-visual-reader
description: Create a single-file, offline HTML “progressive cognitive evolution map” from one or more Feishu/Lark documents, with section-level quote provenance, confidence-scored nodes and relationships, stable stage inheritance, an audit drawer, and an exportable question board. Use for deep-reading visualizations of Feishu documents, not for ordinary document summaries.
---

# Doc Visual Reader

Turn one or more Feishu documents into a directly openable HTML artifact that shows how understanding grows:

1. Establish the macro skeleton and the document’s “why → what → so what”.
2. Open the central black box into roles, mechanisms, and control flow.
3. Correct shallow readings with boundaries, exceptions, and tensions.
4. Close with evidence and explicit unresolved questions.

This is not a heading-by-heading summary. It is a concept map built from the document’s argument, mechanisms, examples, evidence, and gaps.

## Mode Choice

At the start, follow this default and let the user know the alternative:

> 默认生成完整版（不设阶段数与节点数硬上限，按文档复杂度与可读性展开）；也可以要求紧凑版（4 个阶段、14–24 个节点）。

If the user explicitly asks for the compact version, constrain the graph to 4 stages and 14–24 nodes while keeping all four cognitive movements. Otherwise, proceed in complete mode.

## Read Feishu Documents First

Use the available `lark-plugin` flow to read Feishu/Lark documents. Do not use a generic web fetch for `feishu.cn`, `larksuite.com`, or `doubao.com` document URLs.

- Use `lark-doc` or `larkparser` for Docx/Wiki documents.
- Use the matching lark sub-skill for embedded sheets, Bitable blocks, slides, whiteboards, or minutes.
- Do not edit, comment on, or move the source documents.
- If a document is inaccessible, report the document title/URL and the missing permission instead of inventing content.

Capture for each source:

- document title;
- URL or token;
- section path;
- paragraph count or block locator when available;
- whether the evidence is a direct quote, cross-section synthesis, or inference.

When several documents are provided, keep a source matrix before modeling. Do not blend conflicting claims into one confident statement.

## Reading Workflow

### 1. Map the documents

- Read all requested documents, not only their headings.
- Identify each document’s role: proposal, design, operating guide, evaluation criteria, decision record, retrospective, etc.
- Record repeated definitions, agreements, and contradictions across documents.
- Prefer a primary source for each claim. Cross-document synthesis is mid confidence unless every source is explicit.

### 2. Build the cognitive model

Preserve four narrative movements as the default cognitive grammar:

1. **Macro skeleton** — 3–5 top anchors and 1–2 explicit black boxes: background pain, central solution, promised value.
2. **Open the black box** — roles, mechanisms, states, data/control flow, decision rules.
3. **Correct shallow reading** — boundaries, exceptions, counterexamples, conflicting passages, hidden prerequisites.
4. **Close and critique** — representative evidence, unresolved ambiguity, missing definitions, operational gaps.

- **Complete mode (default)**: stage count and node count are not hard-capped. Split any movement into multiple stages when a document or document set has rich layers or cross-document tensions.
- **Compact mode (optional)**: keep strictly to 4 stages and 14–24 nodes by consolidating secondary details into the audit drawer.

Stage titles use:

```text
阶段 X · 阶段定位：一句话点破本阶段主线
```

Stage 1 must stay high-level. Do not start with low-level steps.

### 3. Preserve inheritance

- Stage `N` grows from the graph in stage `N-1`.
- Unchanged background, promise, and anchors keep identical coordinates.
- A black box expands in place into a region box and child nodes.
- A revised claim stays near its old position and is marked as a correction.
- Never discard the previous graph and draw an unrelated new one.

### 4. Ground every claim

Every node and relationship needs:

- a 0–100 confidence;
- a short verbatim quote where possible;
- a verifiable location such as document title + section path + paragraph number/block ID;
- `infer: true` when the conclusion is yours rather than the document’s.

Confidence:

- High 80–100: direct quote, explicit definition, no material ambiguity.
- Mid 45–79: cross-section synthesis, context-dependent claim, partially opened black box.
- Low 0–44: unresolved black box, vague leap, hidden assumption, conflicting passages, or inaccessible evidence.

When later evidence resolves uncertainty, retain the history: `35% → 88%`.

### 5. Build the HTML

Read [references/visualization-spec.md](references/visualization-spec.md) completely before writing HTML, CSS, SVG, or JavaScript. It contains the canonical visual system, geometry, stage animation, filters, audit drawer, question board, and export format.

Requirements:

- one `.html` file;
- inline CSS, SVG, JavaScript;
- no external CDN, fonts, images, scripts, or network requests;
- no page scrollbars;
- no fabricated quotes, section names, or block IDs;
- user-facing language follows the user’s language; for Chinese requests, use direct Chinese prose.

### 6. Validate

Use a real browser when available:

1. Open `?stage=1&anim=0` and every later stage.
2. Screenshot at least 1365×768, 1440×900, and 1920×1080.
3. Run collision checks for nodes, labels, text overflow, and canvas overflow.
4. Verify unchanged nodes keep coordinates and do not animate.
5. Test stage navigation (progress bar and prev/next buttons), filters, label focus, UI font-size scaling, canvas 14px readability, zoom lock, no zoom-out when clicking nodes or opening/resizing drawers, auto-collapsing legend `(?)`, horizontal drawer resizing, drag, node/edge drawers, per-node/edge comments with ochre count badges, code-free evidence blocks, question-board add/remove/dedupe, copy fallback, and Markdown export.
6. Confirm no external requests, console errors, scrollbars, `TODO`s, or invented citations.
7. Deliver only the final HTML unless the user asks for screenshots or test artifacts.

## Content Standards

- Explain the document’s intent before its implementation details.
- Separate direct evidence from synthesis and inference.
- Preserve exact terminology when it carries business meaning.
- Surface conflicting definitions across documents instead of averaging them.
- Treat a successful demo, happy-path screenshot, or isolated metric as evidence of what happened, not proof that the method is generally valid.
- Put detailed quotes, section paths, and follow-up questions in the audit drawer; keep cards concise.
- Keep the graph readable by merging equivalent low-level steps and moving detail into the drawer.
- Do not use “AI-style” transitions, disclaimers, or generic praise in place of analysis.
