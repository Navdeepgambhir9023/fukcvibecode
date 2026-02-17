// Clean operation — hardened implementation
// Removes all injection blocks, verifies integrity via manifest

import fs from "fs-extra";
import path from "path";
import { scanFiles } from "./scan.js";
import { removeBlocks, containsMarker, removeBlocksMulti } from "./block.js";
import {
  loadManifest,
  saveManifest,
  getEntry,
  removeEntry,
  contentHash,
  getTrackedFiles,
} from "./manifest.js";
import { atomicWrite } from "./atomic.js";
import { pool } from "./pool.js";
import { getCommentPrefix } from "./config.js";

/**
 * @typedef {Object} CleanResult
 * @property {number} total - Total files scanned
 * @property {number} cleaned - Files successfully cleaned
 * @property {number} skipped - Files already clean
 * @property {number} errored - Files that failed
 * @property {number} warnings - Files with integrity mismatches
 * @property {Array<{file: string, error: string}>} errors
 * @property {Array<{file: string, reason: string}>} warns
 */

/**
 * Remove injected noise from target files.
 *
 * @param {import('./config.js').VibeFuckerConfig} config
 * @param {Object} [options]
 * @param {(file: string, action: string) => void} [options.onProgress]
 * @param {boolean} [options.dryRun=false]
 * @param {boolean} [options.force=false] - Force clean even if hash mismatch
 * @returns {Promise<CleanResult>}
 */
export async function cleanFiles(config, options = {}) {
  const { onProgress, dryRun = false, force = false } = options;

  const files = await scanFiles(config);
  const manifest = await loadManifest();

  const stats = {
    total: files.length,
    cleaned: 0,
    skipped: 0,
    errored: 0,
    warnings: 0,
    errors: [],
    warns: [],
  };

  // Also check manifest-tracked files that might not be in the scan
  // (e.g., config changed since injection)
  const trackedFiles = manifest ? getTrackedFiles(manifest) : [];
  const allFiles = [...new Set([...files, ...trackedFiles])];
  stats.total = allFiles.length;

  const processFile = async (file) => {
    try {
      if (onProgress) onProgress(file, "cleaning");

      const fullPath = path.resolve(file);

      if (!(await fs.pathExists(fullPath))) {
        // File was deleted since injection
        if (manifest && getEntry(manifest, file)) {
          removeEntry(manifest, file);
          stats.warnings++;
          stats.warns.push({ file, reason: "File deleted since injection" });
        }
        return;
      }

      const content = await fs.readFile(fullPath, "utf-8");

      // Check if file has markers
      if (!containsMarker(content)) {
        if (manifest && getEntry(manifest, file)) {
          // In manifest but no markers — already cleaned or manually edited
          removeEntry(manifest, file);
        }
        stats.skipped++;
        return;
      }

      // Decision 7A: Verify integrity via manifest
      const entry = manifest ? getEntry(manifest, file) : undefined;

      if (entry) {
        const currentHash = contentHash(content);

        if (currentHash !== entry.postHash && !force) {
          stats.warnings++;
          stats.warns.push({
            file,
            reason:
              "File modified since injection. Use --force to clean anyway.",
          });
          return;
        }
      }

      // Remove blocks — use comment prefix from manifest entry, else auto-detect
      const prefix = entry?.commentPrefix || getCommentPrefix(file, config);
      const newContent = removeBlocks(content, prefix);

      // Verify round-trip: cleaned content should match pre-injection hash
      if (entry) {
        const cleanedHash = contentHash(newContent);
        if (cleanedHash !== entry.preHash && !force) {
          stats.warnings++;
          stats.warns.push({
            file,
            reason:
              "Cleaned content does not match original. Possible data loss. Use --force to proceed.",
          });
          return;
        }
      }

      if (content === newContent) {
        stats.skipped++;
        return;
      }

      if (dryRun) {
        stats.cleaned++;
        return;
      }

      // Atomic write
      await atomicWrite(fullPath, newContent);

      // Update manifest
      if (manifest) {
        removeEntry(manifest, file);
      }

      stats.cleaned++;
    } catch (err) {
      stats.errored++;
      stats.errors.push({ file, error: err.message });
    }
  };

  await pool(allFiles, processFile, config.concurrency);

  // Save manifest
  if (!dryRun && manifest) {
    await saveManifest(manifest);
  }

  return stats;
}
