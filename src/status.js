// Status command — cross-references manifest with actual files

import fs from "fs-extra";
import path from "path";
import { scanFiles } from "./scan.js";
import { containsMarker, extractIds } from "./block.js";
import {
  loadManifest,
  getEntry,
  getTrackedFiles,
  contentHash,
} from "./manifest.js";
import { pool } from "./pool.js";

/**
 * @typedef {Object} FileDetail
 * @property {string} file
 * @property {'poisoned'|'clean'|'modified'|'orphaned'|'missing'} status
 * @property {string} [reason]
 */

/**
 * @typedef {Object} StatusResult
 * @property {number} total
 * @property {number} injected
 * @property {number} clean
 * @property {number} modified
 * @property {number} orphaned
 * @property {number} missing
 * @property {FileDetail[]} details
 */

/**
 * Check the injection status of the project.
 *
 * @param {import('./config.js').VibeFuckerConfig} config
 * @param {Object} [options]
 * @param {(file: string) => void} [options.onProgress]
 * @returns {Promise<StatusResult>}
 */
export async function checkStatus(config, options = {}) {
  const { onProgress } = options;

  const files = await scanFiles(config);
  const manifest = await loadManifest();

  const trackedFiles = manifest ? getTrackedFiles(manifest) : [];
  const allFiles = [...new Set([...files, ...trackedFiles])];

  const result = {
    total: allFiles.length,
    injected: 0,
    clean: 0,
    modified: 0,
    orphaned: 0,
    missing: 0,
    details: [],
  };

  const processFile = async (file) => {
    try {
      if (onProgress) onProgress(file);

      const fullPath = path.resolve(file);
      const entry = manifest ? getEntry(manifest, file) : undefined;

      if (!(await fs.pathExists(fullPath))) {
        if (entry) {
          result.missing++;
          result.details.push({
            file,
            status: "missing",
            reason: "Tracked in manifest but file not found",
          });
        }
        return;
      }

      const content = await fs.readFile(fullPath, "utf-8");
      const hasMarkers = containsMarker(content);

      if (entry) {
        // File is in manifest
        const currentHash = contentHash(content);
        if (currentHash === entry.postHash) {
          // Intact injection
          result.injected++;
          result.details.push({ file, status: "poisoned" });
        } else if (hasMarkers) {
          // Modified since injection but still has markers
          result.modified++;
          result.details.push({
            file,
            status: "modified",
            reason: "File modified since injection",
          });
        } else {
          // Markers removed but still in manifest (manually cleaned?)
          result.orphaned++;
          result.details.push({
            file,
            status: "orphaned",
            reason: "In manifest but markers removed",
          });
        }
      } else if (hasMarkers) {
        // Markers present but not in manifest (legacy injection or external)
        result.orphaned++;
        result.details.push({
          file,
          status: "orphaned",
          reason: "Has markers but not in manifest",
        });
      } else {
        result.clean++;
        result.details.push({ file, status: "clean" });
      }
    } catch {
      // Skip errored files in status
      result.details.push({
        file,
        status: "missing",
        reason: "Could not read file",
      });
    }
  };

  await pool(allFiles, processFile, config.concurrency);

  return result;
}
