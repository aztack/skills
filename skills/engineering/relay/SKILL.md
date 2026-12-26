---
name: relay
description: Bidirectional context relay between a main session and a fresh/higher-tier session. Pack minimal context out (out) or compress conclusions back (in) while keeping main-session KV cache intact.
argument-hint: "[out|in] <focus or goal for the next/parent session>"
disable-model-invocation: true
---

# Relay

Move only the minimal sufficient context across sessions—either handing off/escalating work to a fresh agent (`out`), or returning a compressed receipt to the parent session (`in`).

## Mode Selection

Determine the mode from the user's argument or context:
- **`out` (default when starting a handoff)**: Pack the current task/blocker so a fresh agent (or higher thinking level / stronger model) can take over cleanly.
- **`in` (return receipt)**: Compress the completed solution/finding from this child session so the user can paste it back into the main session without polluting its context or breaking its KV cache.

If the user passes extra arguments after the mode, treat them as the exact focus/goal and tailor the document strictly around them.

## Global Rules (Both Modes)

1. **Timestamp & staleness warning (for `out`)**: Start with the current date and time, and explicitly warn the next agent that every claim was true at that moment but may have drifted—verify mutable state (branches, PRs, issues, CI, files) before acting.
2. **Reference, never duplicate**: Do NOT copy content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs, PRs). Reference them by file path, line range, or URL instead.
3. **Redact secrets**: Strip or mask any API keys, tokens, passwords, internal credentials, or personally identifiable information (PII).
4. **No noise**: Omit pleasantries, dead-end rambling, raw tool dumps, and unrelated conversation history. Never invent missing facts—list them under `Open Items`.
5. **Output destination**:
   - In **CLI / filesystem environments**: Save to the OS temporary directory (`$TMPDIR`, else `/tmp`; `%TEMP%` on Windows) as `relay-<mode>-<YYYYMMDD-HHMMSS>.md`—never inside the project workspace. Report the exact file path in your reply.
   - In **Chat / no-filesystem environments**: Output the Markdown block directly for one-click copy.

---

## Mode `out` Template (Pack & Hand Off / Escalate)

```markdown
> **Generated:** YYYY-MM-DD HH:MM (TZ)
> **Notice:** Claims below reflect state at generation time and may have moved on. Verify any mutable state (branches, PRs, issues, files) before acting.

### [Relay Out] Goal & Success Criteria
<One sentence defining the exact problem to solve and what "done" looks like.>

### Hard Constraints & Boundaries
- <Non-negotiable technical, business, or formatting constraints>

### Attempted & Ruled Out
- <Paths already tried and why they failed, to prevent repeating dead ends>

### Minimal Context
<Only the essential snippets, error logs, interfaces, or premises not already in referenced artifacts.>

### Referenced Artifacts
- <path/to/file or URL> — <what it contains>

### Suggested Skills
- `<skill-name>` — <why the next agent should invoke it>

### Expected Output
<Exact deliverable format: e.g., minimal patch / root-cause proof / option trade-off table>

### Open Items
- <Unknowns, missing inputs to confirm first, or "None">
```

---

## Mode `in` Template (Compress & Return Receipt)

Keep this strictly compact so pasting it back into the main session adds minimal tokens and preserves focus.

```markdown
### [Relay In] Conclusion
<1–3 sentences stating the final answer, decision, or fix.>

### Key Rationale / Changes
- <Core evidence supporting the conclusion, or summary of exact changes required in the main session>

### Artifacts Updated / Referenced
- <path/to/file, commit, or URL> — <status or brief note> (or "None")

### Risks & Verification
- <Edge cases, side effects, and concrete next checks the main session should run>
```
