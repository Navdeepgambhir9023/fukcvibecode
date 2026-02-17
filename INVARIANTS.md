# Vibe-Fucker Invariants

These invariants are **non-negotiable**. Any feature, fix, or refactor that violates one is rejected.

## Core Invariants

1. **Comment-only injection** — Injected blocks must be comments. Never executable code.
2. **Byte-for-byte reversibility** — `clean` must restore the exact original file content, verified by SHA-256 hash comparison.
3. **No runtime behavior change** — Injected files must produce identical runtime behavior as the originals.
4. **No syntax breakage** — Files must remain syntactically valid after injection.
5. **Atomic writes** — All file writes use temp file + `fs.rename()`. No partial writes, ever.

## Determinism Invariants

6. **Deterministic IDs** — `SHA-256(filePath + content + seed)[:12]` — same inputs always produce the same 12-char hex ID.
7. **Deterministic template selection** — Same seed + file = same template every time.

## Safety Invariants

8. **Self-injection proof** — Marker string constants are string-split in source code to prevent the tool from detecting its own source files as injected.
9. **No CI-trigger keywords** — Templates must never contain `TODO`, `FIXME`, `HACK`, `XXX`, or `BUG` (case-insensitive).
10. **Binary files skipped** — Files with null bytes in the first 512 bytes are always excluded.
11. **Oversized files skipped** — Files exceeding `maxFileSize` (default 1 MB) are always excluded.

## Reliability Invariants

12. **Single source of truth** — Marker format is defined once in `block.js`. All other modules import from there.
13. **Transactional manifest** — Every injection is recorded in `.vibe-fucker/manifest.json` with pre/post hashes and timestamps.
14. **Error isolation** — One file failing does not abort the batch. Errors are collected and reported.
15. **Idempotent operations** — Double-inject skips already-injected files. Double-clean skips already-clean files.

## Git Invariants

16. **Git-diff friendly** — Injections use clean block markers that diff tools handle gracefully.
17. **Dirty tree warning** — The tool warns (but does not block) injection on a dirty git working tree.
18. **Auto-gitignore** — `.vibe-fucker/` is automatically added to `.gitignore` on first inject.

---

**If a feature violates any of these → it's illegal.**
