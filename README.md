# aztack/skills

English | [中文](./README.zh.md)

Personal Agent Skills collection for daily software engineering, primary-school math education, deep-reading visual explainers, and analytical thinking. Packaged with an explicit plugin manifest (`.claude-plugin/marketplace.json`) for single-skill or full-collection installation via `npx skills`.

## Installation

List all published skills:

```bash
npx skills add aztack/skills --list
```

Install a single skill (for example, `commit-grouped`):

```bash
npx skills add aztack/skills --skill commit-grouped
```

Install all published skills:

```bash
npx skills add aztack/skills --skill '*'
```

Target a specific agent non-interactively (e.g., Codex) or install from a local clone:

```bash
npx skills add aztack/skills --skill relay -a codex -y
npx skills add . --skill relay -a codex -y
```

> If accessing via SSH (or from a private fork), use `git@github.com:aztack/skills.git` as the source.

## Skill Catalog

Published skills are declared in [`.claude-plugin/marketplace.json`](./.claude-plugin/marketplace.json) and organized by domain under `skills/`.

### Engineering (`skills/engineering/`)

| Skill | Description |
| --- | --- |
| [`az-pref`](./skills/engineering/az-pref/SKILL.md) | Personal product, UI/UX, interaction, and workflow defaults for desktop apps, extensions, and interactive UIs. |
| [`commit-grouped`](./skills/engineering/commit-grouped/SKILL.md) | Config-driven Git grouped commit assistant that splits workspace changes into ordered Conventional Commits. |
| [`macos`](./skills/engineering/macos/SKILL.md) | macOS native engineering playbook for Swift, SwiftUI, AppKit, LaunchServices, CGEventTap, Accessibility, and floating `NSPanel` apps. |
| [`mr-msg`](./skills/engineering/mr-msg/SKILL.md) | Generate concise Markdown Merge Request summaries from commit logs between two Git refs. |
| [`rebase-push`](./skills/engineering/rebase-push/SKILL.md) | Safely rebase onto the latest target branch (default `develop`) and force-push with recovery logs and rollback commands. |
| [`relay`](./skills/engineering/relay/SKILL.md) | Bidirectional context relay (`out` / `in`) between a main session and a fresh or higher-tier session without breaking main-session KV cache. |
| [`shell-startup-opt`](./skills/engineering/shell-startup-opt/SKILL.md) | Diagnose and optimize slow interactive shell startup latency. |

### Parenting (`skills/parenting/`)

| Skill | Description |
| --- | --- |
| [`math-exam-paper-generator`](./skills/parenting/primary-school/math/math-exam-paper-generator/SKILL.md) | End-to-end primary-school math unit exam generator producing printable A4 student papers, answer keys, 5-part parent explanations, and error-diagnosis tables. |
| [`math-exam-print-layout`](./skills/parenting/primary-school/math/math-exam-print-layout/SKILL.md) | Self-contained A4 printable HTML/PDF exam layout templates with Playwright pagination overflow checks. |
| [`primary-math-error-patterns`](./skills/parenting/primary-school/math/primary-math-error-patterns/SKILL.md) | PEP primary-school math knowledge points, child error patterns (A–F), distractor design rules, and error code taxonomy (A–L). |

### Reading (`skills/reading/`)

| Skill | Description |
| --- | --- |
| [`deep-book`](./skills/reading/deep/deep-book/SKILL.md) | Distill repositories, e-books, or doc collections into an offline interactive GitBook-style HTML book powered by `deepbook-kit`, with AI follow-up/revision round-trip. |
| [`doc-visual-reader`](./skills/reading/doc-visual-reader/SKILL.md) | Offline single-file HTML progressive cognitive evolution map for Feishu/Lark documents with section-level quote provenance. |
| [`extract-core-prototype`](./skills/reading/extract-core-prototype/SKILL.md) | Distill a complex codebase into a standalone, runnable minimal core prototype (`mini-X`) that preserves real architectural invariants. |
| [`pdf-visual-reader`](./skills/reading/pdf-visual-reader/SKILL.md) | Offline single-file HTML progressive cognitive map for PDF books and long documents with page-cited evidence. |
| [`repo-visual-reader`](./skills/reading/repo-visual-reader/SKILL.md) | Offline single-file HTML architecture evolution map grounded in real files, symbols, commits, and diffs. |

### Thinking (`skills/thinking/`)

| Skill | Description |
| --- | --- |
| [`deep-thinking-guide`](./skills/thinking/deep-thinking-guide/SKILL.md) | Turn source materials or `knowledge-theorizer` outputs into tree-indexed thinking topics (with explicit question-finding methods) and plain-language, step-by-step guided inquiry that builds independent thinking habits. |
| [`knowledge-theorizer`](./skills/thinking/knowledge-theorizer/SKILL.md) | Abstract fragmented, evolving notes, articles, and frontier trends into a multi-lens theoretical framework with dual-perspective diagrams, inevitability analysis, and falsifiable evolution signals. |

## Repository Layout

```text
.
├── .agents/skills/                # Repo-local maintenance skills (create-skill, import-skill)
├── .claude-plugin/
│   └── marketplace.json           # Published skill manifest for npx skills & plugins
├── .commit-grouped.json           # Folder-based grouped commit scopes and ordering
├── CLAUDE.md / AGENTS.md          # Repo conventions
└── skills/
    ├── engineering/               # Daily software engineering & Git workflows (published)
    ├── parenting/                 # Parenting & primary-school education (published)
    ├── reading/                   # Deep-reading visual explainers & distillers (published)
    ├── thinking/                  # Knowledge synthesis & analytical frameworks (published)
    ├── misc/                      # Rarely used, not published by default
    ├── in-progress/               # Public WIP/beta, not published in manifest
    └── deprecated/                # Retired skills, excluded from manifest
```

## Maintaining Skills in This Repo

When working inside this repository, two repo-local meta-skills under `.agents/skills/` automate authoring and imports (both set `metadata.internal: true` so `npx skills add` does not expose them to external installers):

- **`create-skill`**: Design and create a new skill from scratch in the right bucket, then register and verify it.
- **`import-skill`**: Import an existing skill from pasted content, a local path, or a URL, normalize frontmatter and relative paths, place it in the right bucket, and register it.

Key conventions:

- Keep the skill directory name identical to YAML frontmatter `name` (lowercase kebab-case).
- Reference bundled `scripts/`, `references/`, and `assets/` relative to the skill directory—never hardcode `.agents/skills/...` or machine-local absolute paths.
- Update `.claude-plugin/marketplace.json` when adding, renaming, or retiring a published skill (and update `CLAUDE.md` + `.commit-grouped.json` when introducing a new top-level bucket).
- Verify discovery after changes with `npx skills add . --list`.

## License

MIT
