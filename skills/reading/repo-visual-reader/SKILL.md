---
name: repo-visual-reader
description: Create a single-file, offline HTML “architecture evolution map” from a code repository, grounded in real files, symbols, commits, and diffs, with confidence-scored modules and relationships, stable stage inheritance, an audit drawer, and an exportable question board. Use for architecture archaeology, onboarding maps, or codebase visual explainers, not for generic file trees or commit logs.
---

# Repo Visual Reader

Turn a code repository into a directly openable HTML artifact that shows how its architecture became what it is:

1. Recover the original problem and minimum viable architecture.
2. Expand the core mechanisms and real call/data paths.
3. Explain the refactors that changed the design.
4. Converge on `HEAD` and expose hidden assumptions, black boxes, and technical debt.

The artifact is an architecture argument map, not a directory tree and not a commit timeline in visual form.

## Mode Choice

At the start, follow this default and let the user know the alternative:

> 默认生成完整版（不设阶段数与节点数硬上限，按仓库复杂度与架构演进节点展开）；也可以要求紧凑版（4 个阶段、14–24 个节点）。

If the user explicitly asks for the compact version, keep strictly to 4 stages and 14–24 nodes while preserving all four cognitive movements. Otherwise, proceed in complete mode.

Read [references/visualization-spec.md](references/visualization-spec.md) completely before writing HTML, CSS, SVG, or JavaScript. That reference is the editable source of truth for layout, styling, animation, interactions, audit drawers, and the question board.

## Read-Only Archaeology

Never modify the target repository. Do not commit, push, format, install into it, or rewrite generated files inside it.

### 1. Establish the baseline

- Resolve the repository path and current branch/commit.
- Read `README`, manifests, build files, entrypoints, routes, schemas, core configuration, and the most important tests.
- Record the actual branch, short commit hash, and analysis scope. These identifiers must reach the artifact header and Markdown export.
- For monorepos or large repositories, honor the requested subdirectory or core path; do not let incidental tooling dominate the map.

Useful read-only commands:

```bash
git status --short
git branch --show-current
git rev-parse --short HEAD
rg --files
rg -n "<entrypoint-or-symbol>"
git log --reverse --oneline --decorate --stat
git tag --sort=version:refname
git show --stat <commit>
git diff <old>..<new> -- <path>
git blame -L <start>,<end> -- <path>
```

### 2. Choose the investigation mode

- **Git history mode** when meaningful history exists: reconstruct origin, feature milestones, major fixes, and refactors from real commits/tags/diffs.
- **Current architecture mode** when history is shallow or imported once: trace the current call graph, state flow, boundaries, comments, and `git blame` intent.
- State the mode in the artifact or supporting note.

### 3. Read the actual path

- Start from entrypoints and follow imports, call sites, event handlers, schemas, storage, and external boundaries.
- Read enough implementation to explain how data and control actually flow.
- Verify every file path, symbol, line range, commit message, and hash against the checkout.
- Never invent a path, function name, line number, commit, or diff.
- Mark unread internal libraries, generated code, remote services, or opaque external modules as low-confidence black boxes.

## Cognitive Model

Preserve four cognitive movements as the narrative arc:

1. **Origin / MVP** — 3–5 top anchors and 1–2 black boxes: engineering pain, earliest main path, design claim, TODOs.
2. **Mechanism formation** — expand the core black box in place into stable subsystems, state stores, and call/data paths.
3. **Refactor turns** — use real high-impact commits/diffs to explain why the old design was replaced, what abstraction, concurrency protection, fallback, or state-machine constraint was added, and which doubts were resolved.
4. **HEAD and debt** — current architecture plus contradictions between comments/docs and code, weak untested paths, unexplained hacks, hidden globals, external dependencies, and operational gaps.

- **Complete mode (default)**: stage count and node count are not hard-capped; split any movement into multiple stages as the source and refactor history require without discarding the four cognitive movements.
- **Compact mode (optional)**: keep strictly to 4 stages and 14–24 nodes when the user requests a compact overview.

Stage titles use:

```text
阶段 X · 阶段定位：一句话点破本阶段架构演进
```

## Inheritance and Evidence

- Stable modules must keep identical graph coordinates across stages.
- Expanded modules grow from their parent in place. Replaced modules evolve nearby and are visibly marked `修正（替代 [旧模块]）`.
- Every node and relationship needs a 0–100 confidence and a real evidence object.
- High confidence: implementation, type definitions, tests, or commit context agree.
- Mid confidence: multi-file implicit flow, configuration-driven behavior, dynamic injection, or an unexhausted call graph.
- Low confidence: unopened black box, comment/code conflict, no test coverage, external dependency, or unexplained hack.
- When later source reading resolves uncertainty, show the trajectory: `35% → 92%`.

Evidence can be:

- a source snippet with path and line range;
- a commit message with short hash;
- a before/after diff excerpt;
- a schema/type definition;
- a test that proves the behavior.

When the intent is inferred rather than stated, use `infer: true` and say so explicitly.

## HTML Implementation

- Produce one directly openable `.html` file with inline CSS, SVG, and JavaScript.
- No external CDN, web font, image, script, or network request.
- Follow the complete visual/interaction contract in the reference.
- Keep code/path/hash typography monospaced.
- The audit drawer must allow horizontal scrolling for code snippets without stretching the resizable side panel (default 382px).
- Preserve the live code repository; the visualization is an external artifact.

## Critique

The final stage must distinguish:

- what the code proves;
- what commit history only suggests;
- what is inferred from naming;
- what is still a black box;
- what is risky because tests, documentation, or operators are missing.

Do not turn “tests pass” into “the architecture is sound”. Do not turn “the code is old” into “the design is wrong”.

## Validation

Use a real browser where available:

1. Capture every stage with `?stage=N&anim=0`.
2. Run geometry checks for node overlap, label collisions, clipped text, code-block overflow, and canvas overflow.
3. Verify unchanged modules do not move or animate between stages.
4. Exercise every stage (progress bar and prev/next buttons), filters, label-focus mode, UI font-size scaling, canvas 14px readability, zoom/pan, zoom lock, no zoom-out when clicking nodes or opening/resizing drawers, auto-collapsing legend `(?)`, horizontal drawer resizing, drawer, per-node/edge comments with ochre count badges, copy fallback, question-board flow, and Markdown export.
5. Confirm the page has no scrollbars, external requests, console errors, `TODO`s, or fabricated evidence.
6. Verify the target repository still has no working-tree changes caused by this skill.
7. Deliver only the final HTML unless the user requests screenshots or test artifacts.
