# Changelog

All notable changes to this project will be documented in this file.

## [2.0.0] – 2025-06-17

### Added

- **Scatter mode** (`--scatter`) — inject multiple blocks throughout files at code landmarks
- **Theme presets** (`--theme <name>`) — `corporate`, `paranoid`, `legacy`, `chaos`
- **Custom templates** — define your own narrative templates in `.vibefucker.json`
- **Target-specific injection** (`--target <files...>`) — inject only specified files
- **JSON output** (`--json`) — machine-readable output for CI/CD pipelines
- **Quiet mode** (`--quiet`) — suppress all output except errors
- **Verbose mode** (`--verbose`) — per-file progress details
- **30+ language support** — automatic comment prefix per file extension
- **Comment prefix overrides** — `commentPrefixMap` in config
- **GitHub Action** — reusable composite action (`action/action.yml`)
- **VS Code Extension** — editor integration with context menus and palette commands
- **npm publish readiness** — `.npmignore`, prepublish checks, expanded keywords
- **197+ tests** across 9 test suites (Vitest)
- **Comprehensive README** with CLI reference, configuration guide, and safety guarantees

### Changed

- CLI refactored to Commander.js with clean subcommands
- Git safety checks now use async operations
- Config loader validates themes and custom template formats
- Template pool expanded to 25 built-in + 20 theme templates

### Fixed

- Async git operations (no more blocking `execSync`)
- Dead code removal and config validation hardening
- CI-keyword safety check uses word-boundary matching

## [1.0.0] – Initial Release

### Added

- Core inject/clean/status/verify commands
- Deterministic, reversible comment injection
- Manifest-based tracking with SHA-256 hashes
- Atomic file writes (temp + rename)
- Interactive menu mode
- 25 narrative templates
