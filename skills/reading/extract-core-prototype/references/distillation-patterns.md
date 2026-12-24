# Distillation Patterns & Design Archaeology

Read this reference during Phase 1 when deciding what belongs in the mini core versus what to cut, or when reverse-engineering a long-lived / AI-iterated repository.

## Archetype Keep-vs-Cut Heuristics

| System Archetype | Keep in Mini Core (Essential Invariants) | Usually Cut on Pass 1 (Noise / Periphery) |
| --- | --- | --- |
| **Workflow Engine / Agent Harness** | Domain types, atomic persistence (e.g. SQLite WAL), immutable content-addressed objects, DAG/plan admission, pure read-model scheduler, claim/report idempotency, review vs permission separation, replan & uncertain-state recovery | Legacy v1/v2 compat, web observation UI, timeline/log parsers, remote platform sync queues, telemetry/tags, multi-host packaging, precompiled caches |
| **Compiler / Bundler / Transpiler** | Lexer/parser or AST IR, symbol/module graph resolution, 1-2 core transform passes, dependency ordering, minimal codegen & source mapping | Full spec edge cases, incremental watch daemon, plugin marketplace API, minifier micro-optimizations, legacy syntax polyfills |
| **Storage / Database / KV Engine** | On-disk record format, WAL/commit atomicity, B-tree or LSM compaction/memtable core, crash recovery replay, concurrency lock or MVCC snapshot | Distributed sharding, SQL planner cost heuristics, auth/RBAC, backup shipping, admin metrics endpoints |
| **Web / RPC Framework / Runtime** | Request/response lifecycle, router/trie matching, middleware pipeline composition, context propagation, error boundary, real HTTP/TCP listener | Template engines, static asset compression, dozens of built-in plugins, CORS/CSRF presets, cluster manager |
| **Distributed Queue / Consensus** | State machine log replication or lease/ack protocol, term/epoch fencing, idempotent delivery, deterministic fault injection (timeout/drop/duplicate) | Real TLS/mTLS, dynamic cluster membership UI, multi-region replication, Prometheus exporters |

## Excavating AI-Iterated or Heavily Evolved Repositories

Repositories iterated across many rounds of human+AI sessions typically accumulate dense defensive patches alongside genuine design invariants. Separate the two systematically:

1. **Check clone depth first:** If `git rev-list --count HEAD` is `1` (shallow clone) and remote access is available, inspect history in a temporary bare blobless clone (`git clone --bare --filter=blob:none <origin> <tmp>`) and clean up automatically; never mutate the user's checkout.
2. **Read milestone merges, not every commit:** Run `git log --first-parent --reverse --format="%h %ad %s" --date=short -- <core-dir>` to see the arc of major architectural turns.
3. **Inspect migration and design docs:** Files like `docs/migrations.md`, `CHANGELOG.md`, `docs/designs/`, or `ADR/` explicitly label what was retired and why.
4. **Mine negative rules and regression tests:** Whenever a prompt/doc/spec contains an oddly specific prohibition (e.g. "approval never grants permission", "accepted does not mean stopped", "never retry uncertain"), grep its error code into core tests. Each prohibition usually encodes a real invariant worth keeping in the mini prototype.
5. **Check the test suite as executable specification:** Reading 2-3 core integration tests often reveals the exact lifecycle faster than reading a 900-line orchestrator file.

## Sanity Checks Before Writing Code

- Can a senior engineer read the entire mini core in 15-30 minutes?
- Does removing any file or function break at least one named core invariant?
- If the learner jumps from a function in `mini-X` to the real repo via `README.md`, do the type names, states, and event names still match?
