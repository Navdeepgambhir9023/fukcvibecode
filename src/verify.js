// Verify command (Decision 14A)
// Cross-checks manifest against actual file state.

import { loadManifest, verifyManifest } from "./manifest.js";

/**
 * @typedef {Object} VerifyResult
 * @property {boolean} healthy
 * @property {number} total
 * @property {number} intact
 * @property {string[]} modified
 * @property {string[]} missing
 * @property {boolean} hasManifest
 */

/**
 * Verify the integrity of all injected files.
 *
 * @returns {Promise<VerifyResult>}
 */
export async function verifyIntegrity() {
  const manifest = await loadManifest();

  if (!manifest) {
    return {
      healthy: true,
      total: 0,
      intact: 0,
      modified: [],
      missing: [],
      hasManifest: false,
    };
  }

  const report = await verifyManifest(manifest);

  return {
    healthy: report.modified.length === 0 && report.missing.length === 0,
    total: report.total,
    intact: report.intact,
    modified: report.modified,
    missing: report.missing,
    hasManifest: true,
  };
}
