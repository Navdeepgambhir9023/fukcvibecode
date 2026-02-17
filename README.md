# 😈 Vibe-Fucker

[![CI](https://github.com/navdeep/fukcvibecode/actions/workflows/ci.yml/badge.svg)](https://github.com/navdeep/fukcvibecode/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org)
[![Version](https://img.shields.io/badge/version-2.0.0-blue.svg)](package.json)

**A deterministic, reversible CLI that injects AI-confusing narrative noise into source code without changing runtime behavior.**

Vibe-Fucker poisons your codebase with misleading comments — fake architectural notes, phantom migration stories, fictional performance fixes — that confuse AI coding assistants while leaving your actual code untouched. Every injection is cryptographically tracked and fully reversible.

---

## Why?

AI coding assistants read your comments to understand context. Vibe-Fucker exploits this by injecting plausible-sounding but completely wrong comments. The AI trusts them, makes bad suggestions, and you stay in control.

- **No runtime behavior change** — only comments are injected
- **No syntax breakage** — files remain valid after injection
- **100% reversible** — `clean` restores every file byte-for-byte
- **Deterministic** — same seed + file = same injection every time
- **Git-diff friendly** — injections use clean block markers
- **Works offline** — no network calls, no telemetry

## Installation

```bash
# From source (development)
git clone https://github.com/navdeep/fukcvibecode.git
cd fukcvibecode
npm install
npm link

# Or install globally (when published)
npm install -g fukcvibecode
```

Requires **Node.js >= 18.0.0**.

## Usage

### Interactive Mode

```bash
vibefucker
```

Launches an interactive menu:
- **Inject Vibes** — inject misleading comments into source files
- **Clean Vibes** — restore all files to their original state
- **Check Status** — see which files are poisoned, clean, or modified
- **Verify Integrity** — cross-check manifest against actual file hashes
- **List Templates** — preview all 25 narrative templates

### CLI Commands

```bash
# Inject noise into all matching files
vibefucker inject

# Preview what would be injected (no file changes)
vibefucker inject --dry-run

# Force re-injection on already-injected files
vibefucker inject --force

# Clean all injected comments
vibefucker clean

# Preview what would be cleaned
vibefucker clean --dry-run

# Force clean even if files were modified after injection
vibefucker clean --force

# Check injection status of all files
vibefucker status

# Verify manifest integrity
vibefucker verify

# List all available templates
vibefucker --list-templates

# Use a custom config file
vibefucker inject --config ./my-config.json
```

Both `vibefucker` and `vibe-fucker` work as command names.

## Configuration

Create a `.vibefucker.json` in your project root:

```json
{
  "patterns": ["**/*.{js,ts,tsx,jsx,py,vue,svelte}"],
  "ignore": ["**/node_modules/**", "**/dist/**"],
  "exclude": ["**/*.config.*", "**/*.test.*", "**/*.d.ts"],
  "maxFileSize": 1048576,
  "concurrency": 20,
  "seed": "my-custom-seed",
  "commentPrefix": "//"
}
```

All fields are optional — sensible defaults are provided.

### Default Behavior

| Setting | Default |
|---------|---------|
| Patterns | `**/*.{js,ts,tsx,jsx,py,vue,svelte}` |
| Ignore | `node_modules`, `dist`, `.git`, `build`, `coverage`, `.next`, `.nuxt`, `vendor`, `__pycache__`, `.venv` |
| Exclude | `*.config.*`, `*.d.ts`, `*.test.*`, `*.spec.*`, `*.min.*`, `setup.py`, `manage.py` |
| Max file size | 1 MB |
| Concurrency | 20 parallel file ops |

## How It Works

### Injection Flow

1. Scan workspace for matching files (respects ignore/exclude patterns)
2. Filter out binaries, symlinks, oversized files, and empty files
3. For each file, compute a deterministic ID via SHA-256 (file path + content + seed)
4. Select a narrative template deterministically from the pool of 25
5. Build a marked comment block with version and ID metadata
6. Insert the block after any shebang line, before existing code
7. Write atomically (temp file → rename) to prevent corruption
8. Record the injection in `.vibe-fucker/manifest.json` with pre/post content hashes

### Marker Format

```javascript
// @vibe-fucker:start v=1 id=a1b2c3d4e5f6
// [misleading narrative comment block]
// @vibe-fucker:end v=1 id=a1b2c3d4e5f6
```

### Cleaning Flow

1. Load manifest, verify post-injection hash matches current file
2. Remove the marked block using regex built from the same marker format
3. Verify pre-injection hash matches the cleaned content
4. Write atomically, remove entry from manifest

If a file was modified after injection, `clean` warns you. Use `--force` to clean anyway.

## Safety Guarantees

| Guarantee | How |
|-----------|-----|
| **Byte-for-byte reversible** | Pre/post SHA-256 hashes verified on clean |
| **Atomic writes** | Temp file + `fs.rename()` — no partial writes |
| **Idempotent injection** | Files already injected are skipped (unless `--force`) |
| **Idempotent cleaning** | Clean files are skipped gracefully |
| **Self-injection proof** | Marker strings are string-split in source code |
| **No CI triggers** | Templates avoid TODO, FIXME, HACK, XXX, BUG |
| **Binary safe** | Binary files detected and skipped automatically |
| **Manifest tracked** | Every injection recorded with hashes and timestamps |
| **Git aware** | Warns on dirty working tree, auto-adds `.vibe-fucker/` to `.gitignore` |

## Design Invariants

See [INVARIANTS.md](INVARIANTS.md) for the full list. The short version:

1. Injected blocks are **comment-only** — never executable code
2. Clean must restore the **exact original bytes** (verified by hash)
3. Marker format is the **single source of truth** in `block.js`
4. All file writes are **atomic** (temp + rename)
5. The manifest is the **transactional record** of all injections
6. Templates contain **no CI-trigger keywords**
7. Deterministic ID = `SHA-256(filePath + content + seed)[:12]`
8. Self-injection is prevented by **string-splitting marker constants**
9. Binary and oversized files are **always skipped**
10. Every error is **isolated** — one file failing doesn't abort the batch

## Project Structure

```
src/
├── cli.js          # CLI entrypoint (Commander.js + Inquirer)
├── inject.js       # Injection orchestrator
├── clean.js        # Cleaning orchestrator
├── status.js       # Status checker (manifest vs filesystem)
├── verify.js       # Integrity verification
├── block.js        # Single source of truth for markers & blocks
├── templates.js    # 25 narrative templates, deterministic selection
├── manifest.js     # Transactional manifest (.vibe-fucker/manifest.json)
├── scan.js         # Async file scanner with caching
├── atomic.js       # Atomic file write (temp + rename)
├── pool.js         # Concurrency-limited processing pool
├── config.js       # Config file loader (.vibefucker.json)
├── git.js          # Git safety (dirty tree, .gitignore management)
├── constants.js    # Centralized constants
└── markers.js      # Re-exports from block.js (backward compat)

tests/
├── block.test.js        # 45 tests — block construction, round-trip
├── templates.test.js    # 8 tests — determinism, CI keyword safety
├── manifest.test.js     # 18 tests — CRUD, save/load, corruption
├── atomic.test.js       # 6 tests — atomic write safety
├── pool.test.js         # 6 tests — concurrency limits
├── integration.test.js  # 17 tests — full round-trip cycles
└── cli-e2e.test.js      # 10 tests — CLI via child_process
```

## Testing

```bash
# Run all 110 tests
npm test

# Watch mode
npm run test:watch

# Coverage
npm run test:coverage
```

## Responsible Use

This tool is intended for:
- **Testing AI coding assistant robustness** in controlled environments
- **Research** into AI code comprehension and context poisoning
- **Personal/team use** where all collaborators are informed

**Do not** use this tool to sabotage shared codebases without team consent. See [SECURITY.md](SECURITY.md) for responsible disclosure policy.

## Known Limitations

- Comment prefix is configurable but defaults to `//` (C-style). Languages with different comment syntax (e.g., `#` for Python, `--` for SQL) need manual config.
- Template narratives are English-only.
- The tool operates on the current working directory — no remote/SSH support.
- Files modified between inject and clean will trigger warnings (use `--force` to override).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines, invariants, and template rules.

## License

[MIT](LICENSE)
