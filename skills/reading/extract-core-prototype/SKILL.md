---
name: extract-core-prototype
description: Distill a complex, noisy, or heavily evolved codebase into a standalone, runnable minimal core prototype (mini-X) with an end-to-end demo, invariant tests, and optional step-by-step inspection so a reader can rapidly grasp the true architecture and design invariants. Use when the user wants to learn or reverse-engineer a complex project by extracting a clean minimal implementation or stripping defensive/compatibility noise. Do not use for production refactoring, editing the source repository in place, writing ordinary text summaries, or drawing diagrams without runnable code.
---

# Extract Core Prototype

Turn a large or heavily patched repository into a small, honest, runnable core prototype that preserves the real architectural invariants while shedding peripheral and historical noise.

## Boundaries

- **Never mutate the source repository.** Build the prototype in a standalone directory (user-specified path, or a sibling folder such as `mini-<project>`). Respect existing repository rules on temporary files and never auto-commit or push unless explicitly requested.
- **Keep real mechanics, not toy mocks.** If crash-safe persistence, content-addressed hashing, real AST parsing, real sockets, or lock-free queues ARE the architecture, implement the real primitive in miniature rather than replacing it with a fake in-memory map.
- **Preserve domain vocabulary.** Keep the source repository's core nouns, state enums, and event/stage names so every concept learned in the mini prototype maps 1:1 back to the real codebase.
- **Disclose every cut explicitly.** Never silently omit a subsystem; document what was kept, what was cut, and why.

## Workflow

### 1. Measure, Excavate, and Draw the Keep-vs-Cut Boundary

1. **Quantify where the bulk lives first.** Run `scripts/repo_footprint.py <repo-path> [--src <subdir>]` before reading files linearly. Large repositories often hide 60-80% of their line count in UI, observability, cloud sync, generated code, or multi-platform packaging.
2. **Locate the authoritative core.** Read the top-level architecture doc, core type/contract definitions, primary entrypoint/dispatch table, and 1-2 representative core integration tests.
3. **Excavate design intent (when history exists).** Inspect git history, migration notes, ADRs, or regression tests to extract the 3-7 biggest **Problem -> Solution** pivots. This separates essential invariants from accidental legacy baggage, especially in AI-iterated or multi-version repos.
4. **Define the 5-8 Core Invariants and the Keep-vs-Cut table.** Every invariant should answer: *if this rule is removed, what real failure occurs?* Consult [references/distillation-patterns.md](references/distillation-patterns.md) when classifying modules across unfamiliar system archetypes or excavating AI-iterated history.

### 2. Implement the Minimal Runnable Core

- **Size discipline:** Target roughly 300-1,200 lines across 3-6 cohesive source files (typically an order-of-magnitude smaller than the source). Prefer the source project's language and zero/minimal external dependencies so the learner can run it immediately.
- **Clean separation of layers:** Mirror the source repo's essential layer boundaries (e.g., types/contracts, storage/state, planner/compiler, pure read-model/scheduler, runtime/executor, CLI) without copying its wrapper sprawl.
- **Strip noise deliberately:** Drop legacy v1/v2 compatibility branches, telemetry/analytics, UI rendering, remote cloud sync outboxes, cross-OS permission shims, and speculative edge-case guards that obscure the primary mechanism.
- **Write a back-map into the prototype's `README.md`:** Include a concise table mapping each `mini` file to the exact source files (`path:line`) it distills, plus a short list of intentionally omitted subsystems and one-line run commands.

### 3. Prove Every Invariant With Executable Learning Artifacts

Always include these two:

1. **Single-command end-to-end demo (`demo`):** Run a complete realistic scenario in seconds that exercises both the **happy path** and **deliberate invariant rejections** (for example: rejecting an invalid DAG, detecting tamper, blocking an unauthorized side effect, or triggering recovery/replan). Print clear stage banners and resulting state transitions.
2. **Focused invariant test suite (`test`):** Write 5-10 targeted tests, one per core invariant. Verify observable behavior, persistence, and failure rejection rather than string formatting.

Add optional upgrades only when the user requests them or they materially improve comprehension of that specific architecture (read [references/learning-artifacts.md](references/learning-artifacts.md) before building either):

- **Real-driver E2E demo:** Wire a thin CLI/server and drive it with a real external actor (real Agent, real HTTP client, real compiler workload) using live streaming output and crash-safe log persistence.
- **Offline single-file HTML step-by-step replay inspector:** For stateful, event-sourced, or multi-step engines, generate a zero-CDN interactive HTML debugger that steps forward/backward through committed states, shows field-level diffs, and cross-links frozen objects or artifacts.

### 4. Verify and Hand Off

- Execute the demo, test suite, and build/typecheck commands in the new prototype directory. Fix any failure before finishing; if an environment restriction prevents running a real external driver, state the exact error and what was verified locally instead.
- Present a concise learning handoff:
  1. Key historical **Problem -> Solution** pivots (if excavated) and the **Keep vs Cut** summary.
  2. Recommended reading order inside the mini prototype (file by file).
  3. Back-map pointers to the original repository's core files for deeper follow-up.
  4. Exact commands to run the demo, tests, and any optional inspector.
