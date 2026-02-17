// Transactional manifest (Decisions 2B, 6A, 7A, 8A)
//
// The manifest is the single source of truth for injection state.
// Stored at .vibe-fucker/manifest.json
//
// Manifest structure:
// {
//   version: 1,
//   toolVersion: "2.0.0",
//   createdAt: ISO timestamp,
//   updatedAt: ISO timestamp,
//   seed: "",
//   entries: {
//     "relative/path.js": {
//       filePath: "relative/path.js",
//       injectionId: "abc123def456",
//       preHash: "sha256-hex",
//       postHash: "sha256-hex",
//       commentPrefix: "//",
//       timestamp: ISO timestamp,
//       markerVersion: 1
//     }
//   }
// }

import fs from "fs-extra";
import path from "path";
import crypto from "crypto";
import { CONFIG_DIR, MANIFEST_FILE, TOOL_VERSION, MARKER_VERSION } from "./constants.js";
import { atomicWrite } from "./atomic.js";

const MANIFEST_PATH = path.join(CONFIG_DIR, MANIFEST_FILE);

/**
 * Compute SHA-256 hash of content.
 * @param {string} content
 * @returns {string} hex hash
 */
export function contentHash(content) {
  return crypto.createHash("sha256").update(content).digest("hex");
}

/**
 * Create a fresh empty manifest.
 * @param {string} [seed=""]
 * @returns {Object}
 */
function createEmptyManifest(seed = "") {
  return {
    version: 1,
    toolVersion: TOOL_VERSION,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    seed,
    entries: {},
  };
}

/**
 * Load the manifest from disk.
 * Returns null if no manifest exists.
 *
 * @returns {Promise<Object|null>}
 */
export async function loadManifest() {
  const fullPath = path.resolve(MANIFEST_PATH);

  if (!(await fs.pathExists(fullPath))) {
    return null;
  }

  try {
    const raw = await fs.readFile(fullPath, "utf-8");
    const manifest = JSON.parse(raw);

    // Basic validation
    if (!manifest.version || !manifest.entries) {
      throw new Error("Manifest is missing required fields");
    }

    return manifest;
  } catch (err) {
    throw new Error(`Corrupted manifest at ${fullPath}: ${err.message}`);
  }
}

/**
 * Save the manifest atomically.
 *
 * @param {Object} manifest
 */
export async function saveManifest(manifest) {
  const fullPath = path.resolve(MANIFEST_PATH);
  await fs.ensureDir(path.dirname(fullPath));

  manifest.updatedAt = new Date().toISOString();
  const content = JSON.stringify(manifest, null, 2) + "\n";
  await atomicWrite(fullPath, content);
}

/**
 * Add an entry to the manifest for a successfully injected file.
 *
 * @param {Object} manifest
 * @param {string} filePath - Relative path
 * @param {string} injectionId - The injection ID
 * @param {string} preHash - Hash of original content
 * @param {string} postHash - Hash of injected content
 * @param {string} [commentPrefix="//"] - Comment prefix used for this file
 * @param {string[]} [scatterIds=[]] - IDs of scatter blocks (empty for normal mode)
 */
export function addEntry(manifest, filePath, injectionId, preHash, postHash, commentPrefix = "//", scatterIds = []) {
  manifest.entries[filePath] = {
    filePath,
    injectionId,
    preHash,
    postHash,
    commentPrefix,
    scatterIds,
    timestamp: new Date().toISOString(),
    markerVersion: MARKER_VERSION,
  };
}

/**
 * Remove an entry from the manifest.
 *
 * @param {Object} manifest
 * @param {string} filePath - Relative path
 */
export function removeEntry(manifest, filePath) {
  delete manifest.entries[filePath];
}

/**
 * Check if a file is tracked in the manifest.
 *
 * @param {Object} manifest
 * @param {string} filePath
 * @returns {boolean}
 */
export function hasEntry(manifest, filePath) {
  return filePath in manifest.entries;
}

/**
 * Get the entry for a file.
 *
 * @param {Object} manifest
 * @param {string} filePath
 * @returns {Object|undefined}
 */
export function getEntry(manifest, filePath) {
  return manifest.entries[filePath];
}

/**
 * Get all tracked file paths.
 *
 * @param {Object} manifest
 * @returns {string[]}
 */
export function getTrackedFiles(manifest) {
  return Object.keys(manifest.entries);
}

/**
 * Get count of tracked entries.
 *
 * @param {Object} manifest
 * @returns {number}
 */
export function getEntryCount(manifest) {
  return Object.keys(manifest.entries).length;
}

/**
 * Initialize or load manifest for an inject operation.
 *
 * @param {string} [seed=""]
 * @returns {Promise<Object>}
 */
export async function initManifest(seed = "") {
  const existing = await loadManifest();
  if (existing) {
    return existing;
  }
  return createEmptyManifest(seed);
}

/**
 * Verify manifest integrity against actual files.
 * Returns a structured report.
 *
 * @param {Object} manifest
 * @returns {Promise<Object>} Verification report
 */
export async function verifyManifest(manifest) {
  const report = {
    total: 0,
    intact: 0,
    modified: [],
    missing: [],
    orphaned: [],
  };

  const entries = Object.values(manifest.entries);
  report.total = entries.length;

  for (const entry of entries) {
    const fullPath = path.resolve(entry.filePath);

    if (!(await fs.pathExists(fullPath))) {
      report.missing.push(entry.filePath);
      continue;
    }

    try {
      const content = await fs.readFile(fullPath, "utf-8");
      const hash = contentHash(content);

      if (hash === entry.postHash) {
        report.intact++;
      } else {
        report.modified.push(entry.filePath);
      }
    } catch {
      report.missing.push(entry.filePath);
    }
  }

  return report;
}
