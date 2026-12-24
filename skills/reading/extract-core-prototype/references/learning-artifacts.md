# Optional High-Leverage Learning Artifacts

Read this reference only when adding a **real-driver E2E demo** or an **offline single-file HTML step-by-step replay inspector** on top of the mini core prototype.

## 1. Real-Driver End-to-End Demo

Use when a scripted demo alone feels too synthetic and the user wants to watch a real external actor (such as an LLM Agent CLI, real browser/HTTP client, or real compiler workload) drive the mini core.

- **Expose a thin, machine-readable boundary:** Wrap the mini core in a minimal JSON CLI or HTTP server with explicit subcommands and structured `{ ok: true, ... }` / `{ ok: false, error: { code, message } }` responses.
- **Provide a tiny real sample workload:** Bundle a self-contained micro project (30-80 lines of code + real baseline tests + a concise requirement spec with at least one subtle edge case). Copy it into a fresh temp workspace per run so repeated runs stay clean.
- **Stream subprocess output live (never buffer silently):** Use async `spawn` rather than blocking `spawnSync` so the learner sees prompts, thinking/tool calls, commands, and responses in real time. Feed multi-line prompts over stdin and close EOF immediately.
- **Persist logs line-by-line synchronously:** Flush every printed line via synchronous append (`appendFileSync` or unbuffered flush) to a stable log file (plus raw JSONL stream if available) and handle `SIGINT`/`SIGTERM`, so interrupting or disconnecting never loses output.
- **Support both automated and interactive gates:** For human-in-the-loop checkpoints (review, approval, deployment), provide a default hands-free demo mode alongside an `--interactive` flag so the learner can play the human role live.
- **Handle permissions and environment limits transparently:** Keep demo workspace/files readable across user groups when appropriate; if the current sandbox blocks nested model/network calls, report the exact failure honestly and preserve the driver for environments with access.

## 2. Offline Single-File HTML Step-by-Step Replay Inspector

Use when the distilled system records a sequence of committed states, WAL/event rows, or content-addressed objects and stepping through time makes the internals immediately clear.

- **Zero external dependencies:** Inline all CSS and vanilla JS into a single `.html` file with no CDN links so it opens offline in any browser.
- **Safe inline data embedding:** Escape `<`, `>`, and `&` as `\u003c`, `\u003e`, `\u0026` before embedding JSON inside `<script>`, and run a JS syntax check (`node --check`) on the extracted script block to guarantee zero runtime parse errors.
- **Essential interactive panels:**
  1. **Transport & filmstrip bar:** First / Prev / Auto-Play / Next / Last buttons, range scrubber, clickable step chips color-coded by event category, and keyboard shortcuts (`ArrowLeft`, `ArrowRight`, `Space`, `Home`, `End`).
  2. **Reconstructed runtime view at Step `k`:** Recompute the live graph/DAG/scheduler view strictly from Step `k`'s committed snapshot (never leak final state backward).
  3. **Storage ledger & field-level diff:** Show the exact write performed at Step `k`, recursive JSON diff against Step `k-1` (`added` / `changed` / `removed`), cumulative event table, and full snapshot view.
  4. **Bidirectional object/pointer explorer:** Track when each content-addressed object first appears (`NEW` badge), compute reverse references showing every field in Step `k`'s state pointing to that digest, make every hash pill clickable, and display formatted JSON or raw file text.
  5. **Optional trace/file attachments:** Allow attaching raw driver logs (e.g. JSONL) and resulting workspace files in a secondary tab for full-picture inspection.
