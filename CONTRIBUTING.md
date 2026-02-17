# Contributing to Vibe-Fucker

Thanks for your interest in contributing! This project is a deterministic, reversible CLI that injects AI-confusing comments into source code.

## Development Setup

```bash
git clone https://github.com/<your-username>/fukcvibecode.git
cd fukcvibecode
npm install
npm test
```

## Project Structure

```
src/
  cli.js        — CLI entrypoint and command definitions
  block.js      — Single source of truth for injection block build/parse
  inject.js     — Inject operation
  clean.js      — Clean operation
  status.js     — Status command
  verify.js     — Integrity verification
  manifest.js   — Transactional state manifest
  scan.js       — Async file scanner
  config.js     — Config file loader
  templates.js  — Narrative template pool
  constants.js  — Shared constants
  atomic.js     — Atomic file write utility
  pool.js       — Concurrency-limited processing pool
  git.js        — Git safety utilities
  markers.js    — Backward-compatible re-exports (deprecated)
tests/
  block.test.js       — Block module unit tests + round-trip property tests
  templates.test.js   — Template validation tests
  manifest.test.js    — Manifest CRUD + corruption tests
  atomic.test.js      — Atomic write tests
  pool.test.js        — Concurrency pool tests
  integration.test.js — Full inject/clean/status integration tests
  cli-e2e.test.js     — CLI end-to-end tests via child_process
```

## Non-Negotiable Invariants

Before submitting a PR, verify that your changes do not violate these invariants:

1. `clean(inject(original)) === original` — byte-for-byte restoration
2. No file corruption on crash (atomic writes)
3. No silent mutation or silent failure
4. Manifest is the single source of truth
5. All operations are idempotent
6. No runtime behavior change in injected files
7. Injected markers are versioned (`v=1`)

## Running Tests

```bash
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # Coverage report
```

All 110+ tests must pass before submitting a PR.

## Adding Templates

Templates live in `src/templates.js`. Rules:

- Pure comment text only — no executable content
- No CI-trigger keywords: `TODO`, `FIXME`, `HACK`, `XXX`, `BUG`
- Each line must be ≤ 80 characters
- Content should be misleading but benign technical prose
- Templates are selected deterministically by file hash — order matters

## Code Style

- ESM modules (`import`/`export`)
- Explicit over clever
- Per-file error isolation for all batch operations
- DRY: all marker logic lives in `block.js`
- No silent failures — always log or report errors

## Submitting Changes

1. Fork the repo
2. Create a feature branch
3. Write tests for your changes
4. Ensure all tests pass
5. Submit a PR with a clear description

## Reporting Issues

Open an issue with:
- Steps to reproduce
- Expected vs actual behavior
- Node.js version and OS
