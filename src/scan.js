// Async file scanner with session caching (Decisions 11A, 16A, 18A, 19A)

import { glob } from "glob";
import fs from "fs-extra";
import nodeFs from "node:fs/promises";
import path from "path";

/** @type {string[] | null} */
let sessionCache = null;

/**
 * Clear the session cache (for testing or between operations).
 */
export function clearScanCache() {
  sessionCache = null;
}

/**
 * Scan for target files based on config.
 * Results are cached for the duration of the session.
 *
 * @param {import('./config.js').VibeFuckerConfig} config
 * @param {Object} [options]
 * @param {boolean} [options.noCache=false] - Skip cache
 * @param {(count: number) => void} [options.onScanProgress] - Progress callback
 * @returns {Promise<string[]>} Array of relative file paths
 */
export async function scanFiles(config, options = {}) {
  const { noCache = false, onScanProgress } = options;

  if (!noCache && sessionCache !== null) {
    return sessionCache;
  }

  const allIgnore = [...config.ignore, ...config.exclude];

  // Use async glob
  const files = await glob(config.patterns, {
    ignore: allIgnore,
    nodir: true,
    dot: false,
  });

  if (onScanProgress) {
    onScanProgress(files.length);
  }

  // Filter by file size (Decision 18A)
  const filtered = [];

  for (const file of files) {
    const fullPath = path.resolve(file);

    try {
      const stat = await fs.stat(fullPath);

      // Skip symlinks pointing outside project root
      if (stat.isSymbolicLink && stat.isSymbolicLink()) {
        const realPath = await fs.realpath(fullPath);
        const projectRoot = process.cwd();
        if (!realPath.startsWith(projectRoot)) {
          continue; // Skip external symlinks
        }
      }

      if (stat.size > config.maxFileSize) {
        continue;
      }

      // Skip empty files
      if (stat.size === 0) {
        continue;
      }

      // Quick binary check: read first 512 bytes, look for null bytes
      const fh = await nodeFs.open(fullPath, "r");
      const buffer = Buffer.alloc(Math.min(512, stat.size));
      await fh.read(buffer, 0, buffer.length, 0);
      await fh.close();

      if (buffer.includes(0)) {
        continue; // Skip binary files
      }

      filtered.push(file);
    } catch {
      // Skip files we can't stat/read (permission errors, broken symlinks)
      continue;
    }
  }

  sessionCache = filtered;
  return filtered;
}
