// Atomic file write utility (Decision 2A)
// Writes to a temp file, then renames atomically.
// On failure, the original file is untouched.

import fs from "fs-extra";
import path from "path";
import os from "os";
import crypto from "crypto";

/**
 * Write content to a file atomically.
 * 1. Write to a temp file in the same directory (ensures same filesystem)
 * 2. Rename temp to target (atomic on POSIX, near-atomic on Windows)
 * 3. On failure, clean up temp file
 *
 * @param {string} filePath - Absolute path to the target file
 * @param {string} content - Content to write
 */
export async function atomicWrite(filePath, content) {
  const dir = path.dirname(filePath);
  const tmpName = `.vf-tmp-${crypto.randomBytes(6).toString("hex")}`;
  const tmpPath = path.join(dir, tmpName);

  try {
    await fs.writeFile(tmpPath, content, "utf-8");
    await fs.rename(tmpPath, filePath);
  } catch (err) {
    // Clean up temp file if rename failed
    try {
      await fs.remove(tmpPath);
    } catch {
      // Ignore cleanup errors
    }
    throw err;
  }
}
