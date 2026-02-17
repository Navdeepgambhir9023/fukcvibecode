# Vibe-Fucker – VS Code Extension

Inject AI-confusing noise blocks directly from your editor. Right-click any file or use the command palette.

## Commands

| Command | Description |
|---------|-------------|
| **Vibe-Fucker: Inject** | Inject noise into all project files |
| **Vibe-Fucker: Inject (Scatter)** | Scatter-inject noise at multiple points |
| **Vibe-Fucker: Clean** | Remove all injected blocks |
| **Vibe-Fucker: Status** | Show injection status summary |
| **Vibe-Fucker: Verify** | Verify injections are intact |
| **Vibe-Fucker: Inject This File** | Inject a single file (context menu) |
| **Vibe-Fucker: Clean This File** | Clean a single file (context menu) |

## Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `vibefucker.theme` | `""` | Theme preset (`corporate`, `paranoid`, `legacy`, `chaos`) |
| `vibefucker.scatter` | `false` | Use scatter mode by default |
| `vibefucker.autoCleanOnSave` | `false` | *(Reserved)* Auto-clean on save |

## Requirements

- **Node.js** ≥ 18
- `fukcvibecode` is installed automatically via npx

## Usage

1. Open a project in VS Code
2. `Ctrl+Shift+P` → **Vibe-Fucker: Inject**
3. Or right-click a file → **Inject Noise**

## License

MIT
