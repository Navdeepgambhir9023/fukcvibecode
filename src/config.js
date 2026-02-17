// Config file loader (Decision 4A)
// Loads .vibefucker.json from the project root.
// Falls back to sensible defaults.

import fs from "fs-extra";
import path from "path";
import {
  CONFIG_FILE,
  DEFAULT_PATTERNS,
  DEFAULT_IGNORE,
  DEFAULT_EXCLUDE_FILES,
  MAX_FILE_SIZE_BYTES,
  CONCURRENCY_LIMIT,
  COMMENT_PREFIX_MAP,
} from "./constants.js";
import { getThemeTemplates, getThemeNames } from "./templates.js";

/**
 * @typedef {Object} VibeFuckerConfig
 * @property {string[]} patterns - Glob patterns for target files
 * @property {string[]} ignore - Glob patterns to ignore (directories)
 * @property {string[]} exclude - Glob patterns to exclude (specific files)
 * @property {number} maxFileSize - Maximum file size in bytes
 * @property {number} concurrency - Maximum concurrent file operations
 * @property {string} seed - Optional seed for deterministic variation
 * @property {string} commentPrefix - Fallback comment prefix
 * @property {Object<string, string>} commentPrefixMap - Extension → prefix overrides
 * @property {string[][]} [templates] - Custom templates (appended to built-in pool)
 * @property {string} [theme] - Theme preset name (corporate, paranoid, legacy, chaos)
 */

const DEFAULT_CONFIG = {
  patterns: DEFAULT_PATTERNS,
  ignore: DEFAULT_IGNORE,
  exclude: DEFAULT_EXCLUDE_FILES,
  maxFileSize: MAX_FILE_SIZE_BYTES,
  concurrency: CONCURRENCY_LIMIT,
  seed: "",
  commentPrefix: "//",
  commentPrefixMap: {},
  templates: [],
  theme: "",
};

/**
 * Load config from .vibefucker.json, merged with defaults.
 *
 * @param {string} [configPath] - Explicit config path (--config flag)
 * @returns {Promise<VibeFuckerConfig>}
 */
export async function loadConfig(configPath) {
  const resolvedPath = configPath
    ? path.resolve(configPath)
    : path.resolve(CONFIG_FILE);

  let userConfig = {};

  if (await fs.pathExists(resolvedPath)) {
    try {
      const raw = await fs.readFile(resolvedPath, "utf-8");
      userConfig = JSON.parse(raw);
    } catch (err) {
      throw new Error(
        `Failed to parse config file at ${resolvedPath}: ${err.message}`
      );
    }
  } else if (configPath) {
    // If user explicitly specified a config path and it doesn't exist, error
    throw new Error(`Config file not found: ${resolvedPath}`);
  }
  // else: no config file, use defaults silently

  // Merge: user arrays replace defaults (not merge), scalars override
  const config = {
    patterns: userConfig.patterns || DEFAULT_CONFIG.patterns,
    ignore: [
      ...DEFAULT_CONFIG.ignore,
      ...(userConfig.ignore || []),
    ],
    exclude: [
      ...DEFAULT_CONFIG.exclude,
      ...(userConfig.exclude || []),
    ],
    maxFileSize:
      userConfig.maxFileSize !== undefined
        ? userConfig.maxFileSize
        : DEFAULT_CONFIG.maxFileSize,
    concurrency:
      userConfig.concurrency !== undefined
        ? userConfig.concurrency
        : DEFAULT_CONFIG.concurrency,
    seed: userConfig.seed || DEFAULT_CONFIG.seed,
    commentPrefix:
      userConfig.commentPrefix !== undefined
        ? userConfig.commentPrefix
        : DEFAULT_CONFIG.commentPrefix,
    commentPrefixMap: {
      ...DEFAULT_CONFIG.commentPrefixMap,
      ...(userConfig.commentPrefixMap || {}),
    },
    templates: userConfig.templates || DEFAULT_CONFIG.templates,
    theme: userConfig.theme || DEFAULT_CONFIG.theme,
  };

  // Validate
  if (config.maxFileSize <= 0) {
    throw new Error(`Invalid maxFileSize: ${config.maxFileSize}. Must be > 0.`);
  }
  if (config.concurrency <= 0 || !Number.isInteger(config.concurrency)) {
    throw new Error(`Invalid concurrency: ${config.concurrency}. Must be a positive integer.`);
  }
  if (typeof config.commentPrefix !== "string" || config.commentPrefix.length === 0) {
    throw new Error(`Invalid commentPrefix: must be a non-empty string.`);
  }

  // Validate theme
  if (config.theme && !getThemeTemplates(config.theme)) {
    const valid = getThemeNames().join(", ");
    throw new Error(`Unknown theme: "${config.theme}". Available themes: ${valid}`);
  }

  // Validate custom templates
  if (config.templates.length > 0) {
    for (let i = 0; i < config.templates.length; i++) {
      const t = config.templates[i];
      if (!Array.isArray(t) || t.length === 0 || !t.every((l) => typeof l === "string")) {
        throw new Error(`Invalid template at index ${i}: must be a non-empty array of strings.`);
      }
    }
  }

  // Resolve theme into templates (theme templates are appended to custom templates)
  if (config.theme) {
    const themeTemplates = getThemeTemplates(config.theme);
    config.templates = [...config.templates, ...themeTemplates];
  }

  return config;
}

/**
 * Resolve the comment prefix for a specific file.
 * Priority: user commentPrefixMap > built-in COMMENT_PREFIX_MAP > config.commentPrefix fallback.
 *
 * @param {string} filePath - File path (used to extract extension)
 * @param {VibeFuckerConfig} config
 * @returns {string} The resolved comment prefix
 */
export function getCommentPrefix(filePath, config) {
  const ext = path.extname(filePath).toLowerCase();

  // 1. User override map (highest priority)
  if (config.commentPrefixMap && config.commentPrefixMap[ext]) {
    return config.commentPrefixMap[ext];
  }

  // 2. Built-in language map
  if (COMMENT_PREFIX_MAP[ext]) {
    return COMMENT_PREFIX_MAP[ext];
  }

  // 3. Fallback to config default
  return config.commentPrefix;
}
