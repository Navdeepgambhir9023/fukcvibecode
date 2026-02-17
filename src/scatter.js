// Scatter module — injects multiple comment blocks throughout a file
// Uses heuristic line detection (no AST) to find good injection points:
// - Before function/class/method definitions
// - Before import/require blocks
// - After blank-line-separated blocks

import crypto from "crypto";
import {
  MARKER_START_TAG,
  MARKER_END_TAG,
  MARKER_VERSION,
} from "./constants.js";
import { selectTemplate } from "./templates.js";

/**
 * Compute a deterministic sub-ID for a scatter point.
 * Derived from the file's base ID + the line index to ensure uniqueness.
 *
 * @param {string} baseId - The file's base injection ID (12-char hex)
 * @param {number} index - The scatter point index
 * @returns {string} 12-char hex sub-ID
 */
function scatterId(baseId, index) {
  const input = baseId + ":" + index;
  return crypto.createHash("sha256").update(input).digest("hex").slice(0, 12);
}

/**
 * Build a short scatter comment block (2-3 narrative lines).
 *
 * @param {string} id - The scatter point ID
 * @param {string} commentPrefix - Comment prefix for the language
 * @param {string[][]} [customTemplates] - Optional custom templates
 * @returns {string} The scatter block with trailing newline
 */
function buildScatterBlock(id, commentPrefix, customTemplates) {
  const seed = parseInt(id.slice(0, 8), 16);
  const template = selectTemplate(seed, customTemplates);
  // Use first 2-3 lines of the template for a shorter scatter block
  const lines = template.slice(0, Math.min(3, template.length));

  const startMarker = `${commentPrefix} ${MARKER_START_TAG} v=${MARKER_VERSION} id=${id}`;
  const endMarker = `${commentPrefix} ${MARKER_END_TAG} v=${MARKER_VERSION} id=${id}`;
  const narrativeLines = lines.map((line) => `${commentPrefix} ${line}`);

  return [startMarker, ...narrativeLines, endMarker].join("\n") + "\n";
}

// Patterns that indicate a good injection point (line AFTER which we don't inject,
// but line BEFORE which we inject).
const SCATTER_PATTERNS = [
  // JS/TS
  /^(?:export\s+)?(?:async\s+)?function\s+\w/,
  /^(?:export\s+)?class\s+\w/,
  /^(?:export\s+)?const\s+\w+\s*=\s*(?:async\s+)?\(/,
  /^(?:export\s+)?const\s+\w+\s*=\s*(?:async\s+)?function/,
  /^(?:export\s+)?(?:let|var)\s+\w+\s*=\s*(?:async\s+)?\(/,
  // Python
  /^(?:async\s+)?def\s+\w/,
  /^class\s+\w/,
  // Ruby
  /^def\s+\w/,
  /^module\s+\w/,
  // Go
  /^func\s+[\w(]/,
  /^type\s+\w+\s+struct/,
  // Rust
  /^(?:pub\s+)?fn\s+\w/,
  /^(?:pub\s+)?struct\s+\w/,
  /^(?:pub\s+)?enum\s+\w/,
  /^impl\s/,
  // Java/Kotlin
  /^(?:public|private|protected)\s+(?:static\s+)?(?:class|interface|void|int|String|boolean|long|double|float)\s/,
  // Lua
  /^(?:local\s+)?function\s+\w/,
  // Shell
  /^\w+\s*\(\)\s*\{/,
];

/**
 * Find scatter injection points in file content.
 * Returns line indices (0-based) where blocks should be inserted BEFORE.
 *
 * @param {string} content - File content
 * @param {string} baseId - Base ID for deterministic selection
 * @param {number} [maxPoints=5] - Maximum number of scatter points
 * @returns {number[]} Sorted line indices for injection
 */
export function findScatterPoints(content, baseId, maxPoints = 5) {
  const lines = content.split("\n");
  const candidates = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trimStart();
    if (trimmed.length === 0) continue;

    for (const pattern of SCATTER_PATTERNS) {
      if (pattern.test(trimmed)) {
        // Don't inject at line 0 (handled by normal injection)
        if (i > 0) {
          candidates.push(i);
        }
        break;
      }
    }
  }

  if (candidates.length === 0) return [];

  // Deterministically select up to maxPoints from candidates
  // Use the baseId to seed selection
  const seed = parseInt(baseId.slice(0, 8), 16);
  const selected = [];

  if (candidates.length <= maxPoints) {
    return candidates;
  }

  // Deterministic sampling: pick evenly spaced + jitter from seed
  const step = candidates.length / maxPoints;
  for (let i = 0; i < maxPoints; i++) {
    const idx = Math.floor((i * step + seed) % candidates.length);
    if (!selected.includes(candidates[idx])) {
      selected.push(candidates[idx]);
    }
  }

  return selected.sort((a, b) => a - b);
}

/**
 * Insert scatter blocks into file content at the specified points.
 *
 * @param {string} content - Original file content
 * @param {string} baseId - Base injection ID
 * @param {string} commentPrefix - Comment prefix for the language
 * @param {number} [maxPoints=5] - Maximum scatter points
 * @param {string[][]} [customTemplates] - Optional custom templates
 * @returns {{ content: string, ids: string[] }} Modified content and scatter IDs
 */
export function insertScatterBlocks(content, baseId, commentPrefix, maxPoints = 5, customTemplates) {
  const points = findScatterPoints(content, baseId, maxPoints);

  if (points.length === 0) {
    return { content, ids: [] };
  }

  const lines = content.split("\n");
  const ids = [];
  const result = [];
  let pointIdx = 0;

  for (let i = 0; i < lines.length; i++) {
    // Insert scatter block before this line if it's a scatter point
    if (pointIdx < points.length && i === points[pointIdx]) {
      const id = scatterId(baseId, pointIdx);
      ids.push(id);
      const block = buildScatterBlock(id, commentPrefix, customTemplates);
      result.push(block.trimEnd()); // block already has trailing \n, push without double-newline
      pointIdx++;
    }
    result.push(lines[i]);
  }

  return { content: result.join("\n"), ids };
}
