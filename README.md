# 😈 Vibe-Fucker

[![CI](https://github.com/navdeep/fukcvibecode/actions/workflows/ci.yml/badge.svg)](https://github.com/navdeep/fukcvibecode/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org)
[![Version](https://img.shields.io/badge/version-2.0.0-blue.svg)](package.json)
[![npm](https://img.shields.io/npm/v/fukcvibecode)](https://www.npmjs.com/package/fukcvibecode)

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
- **30+ languages** — automatic comment prefix per file extension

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

# Skip git safety checks
vibefucker inject --force

# Scatter blocks throughout files (more confusing to AI)
vibefucker inject --scatter

# Only inject specific files
vibefucker inject --target src/app.js src/utils.ts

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

### Output Modes

```bash
# Machine-readable JSON output
vibefucker inject --json

# Suppress all output except errors
vibefucker inject --quiet

# Show per-file progress details
vibefucker inject --verbose
```

Both `vibefucker` and `vibe-fucker` work as command names.

## Scatter Mode

The `--scatter` flag is the key differentiator. Instead of inserting one comment block at the top of each file, scatter mode injects **multiple smaller blocks throughout the file** — before function definitions, class declarations, and other code landmarks.

```bash
vibefucker inject --scatter
```

This is far more effective at confusing AI because:
- Context pollution is distributed across the entire file
- AI assistants weight nearby comments heavily when generating code
- Each scatter block has a unique ID and is independently trackable
- Cleaning still restores files byte-for-byte

Scatter mode uses heuristic pattern matching (no AST required) to detect injection points in 10+ languages: JS/TS, Python, Go, Rust, Ruby, Lua, Shell, Java/Kotlin, and more.

## Multi-Language Support

Vibe-Fucker automatically detects the correct comment syntax for 30+ file extensions:

| Prefix | Languages |
|--------|----------|
| `//` | JavaScript, TypeScript, Go, Rust, C, C++, Java, Kotlin, Swift, PHP, Dart, Scala |
| `#` | Python, Ruby, Shell, YAML, TOML, Perl, R, Makefile, Dockerfile, Terraform |
| `--` | Lua, SQL, Haskell, Elm, PureScript |

No configuration needed — just run `inject` and each file gets the right comment prefix.

Override per-extension in `.vibefucker.json`:
```json
{
  "commentPrefixMap": {
    ".py": ";;;"
  }
}
```

## Theme Presets

Use `--theme` to inject with a specific narrative style:

```bash
vibefucker inject --theme corporate
vibefucker inject --theme paranoid
vibefucker inject --theme legacy
vibefucker inject --theme chaos
```

| Theme | Style |
|-------|-------|
| `corporate` | Enterprise buzzwords, management directives, compliance jargon |
| `paranoid` | Security audit narratives, threat models, penetration test references |
| `legacy` | Legacy migration horror stories, deprecated API tales, tech debt sagas |
| `chaos` | Quantum computing nonsense, cosmic ray handlers, paradox resolvers |

Theme templates are appended to the built-in pool, increasing variety. You can also define your own templates in config (see below).

### Custom Templates

Add custom templates in `.vibefucker.json`:

```json
{
  "templates": [
    ["Line one of my custom narrative.", "Line two.", "Line three."],
    ["Another custom template.", "With multiple lines."]
  ],
  "theme": "paranoid"
}
```

Custom templates and theme templates stack — they're all appended to the built-in pool.

## Configuration

Create a `.vibefucker.json` in your project root:

```json
{
  "patterns": ["**/*.{js,ts,tsx,jsx,vue,svelte}", "**/*.{py,rb,sh}"],
  "ignore": ["**/node_modules/**", "**/dist/**"],
  "exclude": ["**/*.config.*", "**/*.test.*", "**/*.d.ts"],
  "maxFileSize": 1048576,
  "concurrency": 20,
  "seed": "my-custom-seed",
  "commentPrefix": "//",
  "commentPrefixMap": {}
}
```

All fields are optional — sensible defaults are provided.

### Default Behavior

| Setting | Default |
|---------|---------|
| Patterns | JS/TS/Vue/Svelte, Python/Ruby/Shell, Go/Rust/C/C++/Java/Kotlin/Swift/PHP, Lua/SQL |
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
5. Resolve comment prefix for the file's language (auto-detect or config override)
6. Build a marked comment block with version and ID metadata
7. **[scatter mode]** Find code landmarks and insert additional blocks throughout
8. Insert the block after any shebang line, before existing code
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
| **Language safe** | Correct comment prefix per file extension — no syntax breakage |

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
├── templates.js    # 25+ narrative templates + 4 theme presets
├── manifest.js     # Transactional manifest (.vibe-fucker/manifest.json)
├── scan.js         # Async file scanner with caching
├── atomic.js       # Atomic file write (temp + rename)
├── pool.js         # Concurrency-limited processing pool
├── scatter.js      # Scatter mode — multi-point injection
├── config.js       # Config file loader (.vibefucker.json)
├── git.js          # Git safety (dirty tree, .gitignore management)
├── constants.js    # Centralized constants + language map

tests/
├── block.test.js        # 58 tests — block construction, multi-prefix
├── scatter.test.js      # 16 tests — scatter point detection, round-trip
├── templates.test.js    # 16 tests — determinism, CI keywords, themes
├── manifest.test.js     # 18 tests — CRUD, save/load, corruption
├── atomic.test.js       # 6 tests — atomic write safety
├── pool.test.js         # 6 tests — concurrency limits
├── unit.test.js         # 26 tests — scan, config, prefix resolution
├── integration.test.js  # 36 tests — full round-trip cycles
└── cli-e2e.test.js      # 20+ tests — CLI via child_process
```

## Testing

```bash
# Run all 200+ tests
npm test

# Watch mode
npm run test:watch

# Coverage
npm run test:coverage
```

## CLI Reference

| Command | Description |
|---------|-------------|
| `vibefucker inject` | Inject noise into matched files |
| `vibefucker clean` | Remove all injected noise |
| `vibefucker status` | Show injection status |
| `vibefucker verify` | Verify manifest integrity |

| Flag | Applies To | Description |
|------|-----------|-------------|
| `--dry-run` | inject, clean | Preview without writing |
| `--force` | inject, clean | Skip safety checks / force clean |
| `--scatter` | inject | Scatter blocks throughout files |
| `--theme <name>` | inject | Use a theme preset (corporate, paranoid, legacy, chaos) |
| `--target <files...>` | inject | Only inject specific files |
| `--config <path>` | inject, clean, status | Custom config file path |
| `--json` | all | Machine-readable JSON output |
| `--quiet` | all | Suppress output except errors |
| `--verbose` | all | Show per-file progress |
| `--list-templates` | global | Preview all narrative templates |

## GitHub Action

Use the reusable GitHub Action to inject noise in CI/CD:

```yaml
- name: Inject vibe noise
  uses: Navdeepgambhir9023/fukcvibecode/action@main
  with:
    command: inject
    theme: corporate
    scatter: true
```

See [`action/action.yml`](action/action.yml) and [`action/example-workflow.yml`](action/example-workflow.yml) for full configuration.

## VS Code Extension

The [`vscode-extension/`](vscode-extension/) directory contains a VS Code extension with:

- **Command Palette**: Inject, Clean, Status, Verify, List Templates
- **Context Menus**: Right-click any file → Inject / Clean
- **Settings**: Default theme, scatter mode toggle

Install from source:
```bash
cd vscode-extension
npm install
# Press F5 in VS Code to launch Extension Development Host
```

## Responsible Use

This tool is intended for:
- **Testing AI coding assistant robustness** in controlled environments
- **Research** into AI code comprehension and context poisoning
- **Personal/team use** where all collaborators are informed

**Do not** use this tool to sabotage shared codebases without team consent. See [SECURITY.md](SECURITY.md) for responsible disclosure policy.

## Known Limitations

- Template narratives are English-only.
- The tool operates on the current working directory — no remote/SSH support.
- Files modified between inject and clean will trigger warnings (use `--force` to override).
- Scatter mode uses heuristic pattern matching, not AST — may miss unusual code patterns.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines, invariants, and template rules.

## License

[MIT](LICENSE)
