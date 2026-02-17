// Inject operation — hardened implementation
// Uses: block module, manifest, atomic writes, concurrency pool

import fs from "fs-extra";
import path from "path";
import { scanFiles } from "./scan.js";
import { computeId, buildBlock, containsMarker, insertBlock } from "./block.js";
import { initManifest, saveManifest, addEntry, hasEntry, contentHash } from "./manifest.js";
import { atomicWrite } from "./atomic.js";
import { pool } from "./pool.js";
import { getCommentPrefix } from "./config.js";
import { insertScatterBlocks } from "./scatter.js";

/**
 * @typedef {Object} InjectResult
 * @property {number} total - Total files scanned
 * @property {number} injected - Files successfully injected
 * @property {number} skipped - Files skipped (already injected)
 * @property {number} errored - Files that failed
 * @property {Array<{file: string, error: string}>} errors - Error details
 */

/**
 * Inject noise into target files.
 *
 * @param {import('./config.js').VibeFuckerConfig} config
 * @param {Object} [options]
 * @param {(file: string, action: string) => void} [options.onProgress]
 * @param {boolean} [options.dryRun=false]
 * @param {boolean} [options.scatter=false] - Scatter blocks throughout files
 * @param {string[]} [options.targets] - Specific files to inject (skips scan)
 * @returns {Promise<InjectResult>}
 */
export async function injectFiles(config, options = {}) {
  const { onProgress, dryRun = false, targets, scatter = false } = options;

  const files = targets && targets.length > 0 ? targets : await scanFiles(config);
  const manifest = await initManifest(config.seed);

  const stats = {
    total: files.length,
    injected: 0,
    skipped: 0,
    errored: 0,
    errors: [],
  };

  const processFile = async (file) => {
    try {
      if (onProgress) onProgress(file, "scanning");

      const fullPath = path.resolve(file);

      // Decision 7A: Check manifest first (source of truth for state)
      if (hasEntry(manifest, file)) {
        stats.skipped++;
        return;
      }

      const content = await fs.readFile(fullPath, "utf-8");

      // Secondary check: markers in file but not in manifest (orphaned)
      if (containsMarker(content)) {
        stats.skipped++;
        return;
      }

      // Decision 1A: Deterministic ID from path + content + seed
      const id = computeId(file, content, config.seed);

      // Phase A: Per-file comment prefix resolution
      const prefix = getCommentPrefix(file, config);
      const customTemplates = config.templates && config.templates.length > 0 ? config.templates : undefined;
      const block = buildBlock(id, prefix, customTemplates);

      let newContent;
      let scatterIds = [];

      if (scatter) {
        // B1: Scatter mode — inject header block + scatter blocks throughout
        newContent = insertBlock(content, block);
        const scatterResult = insertScatterBlocks(newContent, id, prefix, 5, customTemplates);
        newContent = scatterResult.content;
        scatterIds = scatterResult.ids;
      } else {
        newContent = insertBlock(content, block);
      }

      if (dryRun) {
        stats.injected++;
        return;
      }

      if (onProgress) onProgress(file, "injecting");

      // Decision 2A: Atomic write
      await atomicWrite(fullPath, newContent);

      // Decision 6A: Update manifest
      const preHash = contentHash(content);
      const postHash = contentHash(newContent);
      addEntry(manifest, file, id, preHash, postHash, prefix, scatterIds);

      stats.injected++;
    } catch (err) {
      // Decision 10A: Per-file error isolation
      stats.errored++;
      stats.errors.push({ file, error: err.message });
    }
  };

  // Decision 17A: Concurrency-limited pool
  await pool(files, processFile, config.concurrency);

  // Save manifest atomically (Decision 2B)
  if (!dryRun && stats.injected > 0) {
    await saveManifest(manifest);
  }

  return stats;
}
