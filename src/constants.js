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

export const DEFAULT_PATTERNS = ["**/*.{js,ts,tsx,jsx,py,vue,svelte}"];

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
