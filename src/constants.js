// Constants for vibe-fucker
// String-split to avoid self-detection during injection/cleaning

export const MARKER_PREFIX = "@vibe" + "-fucker";
export const MARKER_START_TAG = MARKER_PREFIX + ":start";
export const MARKER_END_TAG = MARKER_PREFIX + ":end";
export const MARKER_VERSION = 1;

export const CONFIG_DIR = ".vibe-fucker";
export const CONFIG_FILE = ".vibefucker.json";
export const MANIFEST_FILE = "manifest.json";
export const TOOL_VERSION = "2.0.0";

export const DEFAULT_PATTERNS = [
  "**/*.{js,ts,tsx,jsx,vue,svelte}",
  "**/*.{py,rb,sh,bash,zsh}",
  "**/*.{go,rs,c,cpp,h,hpp,java,kt,swift,php}",
  "**/*.{lua,sql}",
];

// Map file extensions to their single-line comment prefix.
// Used by getCommentPrefix() to auto-detect the correct syntax.
export const COMMENT_PREFIX_MAP = {
  // C-style: //
  ".js": "//",
  ".ts": "//",
  ".tsx": "//",
  ".jsx": "//",
  ".vue": "//",
  ".svelte": "//",
  ".go": "//",
  ".rs": "//",
  ".c": "//",
  ".cpp": "//",
  ".h": "//",
  ".hpp": "//",
  ".java": "//",
  ".kt": "//",
  ".swift": "//",
  ".php": "//",
  ".scala": "//",
  ".dart": "//",
  ".m": "//",
  // Hash-style: #
  ".py": "#",
  ".rb": "#",
  ".sh": "#",
  ".bash": "#",
  ".zsh": "#",
  ".yaml": "#",
  ".yml": "#",
  ".toml": "#",
  ".pl": "#",
  ".pm": "#",
  ".r": "#",
  ".R": "#",
  ".jl": "#",
  // Double-dash: --
  ".lua": "--",
  ".sql": "--",
  ".hs": "--",
  ".elm": "--",
  ".ada": "--",
};

export const DEFAULT_IGNORE = [
  "**/node_modules/**",
  "**/dist/**",
  "**/.git/**",
  "**/.vibe-fucker/**",
  "**/build/**",
  "**/coverage/**",
  "**/.next/**",
  "**/.nuxt/**",
  "**/vendor/**",
  "**/__pycache__/**",
  "**/.venv/**",
  "**/venv/**",
];

export const DEFAULT_EXCLUDE_FILES = [
  "**/*.config.*",
  "**/*.d.ts",
  "**/*.test.*",
  "**/*.spec.*",
  "**/*.min.*",
  "**/*.min.js",
  "**/*.bundle.*",
  "**/Makefile",
  "**/Rakefile",
  "**/setup.py",
  "**/manage.py",
  "**/conftest.py",
  "**/webpack.config.*",
  "**/rollup.config.*",
  "**/vite.config.*",
  "**/vitest.config.*",
  "**/jest.config.*",
  "**/tsconfig.*",
  "**/package.json",
  "**/package-lock.json",
  "**/yarn.lock",
  "**/pnpm-lock.yaml",
  "**/.eslintrc.*",
  "**/.prettierrc.*",
];

export const MAX_FILE_SIZE_BYTES = 1024 * 1024; // 1MB default

export const CONCURRENCY_LIMIT = 20;
