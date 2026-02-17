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
} from "./constants.js";

/**
 * @typedef {Object} VibeFuckerConfig
 * @property {string[]} patterns - Glob patterns for target files
 * @property {string[]} ignore - Glob patterns to ignore (directories)
 * @property {string[]} exclude - Glob patterns to exclude (specific files)
 * @property {number} maxFileSize - Maximum file size in bytes
 * @property {number} concurrency - Maximum concurrent file operations
 * @property {string} seed - Optional seed for deterministic variation
 * @property {string} commentPrefix - Comment prefix override
 */

const DEFAULT_CONFIG = {
  patterns: DEFAULT_PATTERNS,
  ignore: DEFAULT_IGNORE,
  exclude: DEFAULT_EXCLUDE_FILES,
  maxFileSize: MAX_FILE_SIZE_BYTES,
  concurrency: CONCURRENCY_LIMIT,
  seed: "",
  commentPrefix: "//",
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
  return {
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
    commentPrefix: userConfig.commentPrefix || DEFAULT_CONFIG.commentPrefix,
  };
}
