// Git safety utilities (Decision 13A, Phase 5)

import { execSync } from "child_process";
import fs from "fs-extra";
import path from "path";
import { CONFIG_DIR } from "./constants.js";

/**
 * Check if the current directory is inside a git repository.
 * @returns {boolean}
 */
export function isGitRepo() {
  try {
    execSync("git rev-parse --is-inside-work-tree", {
      stdio: "pipe",
      encoding: "utf-8",
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Check if the git working tree is dirty (uncommitted changes).
 * @returns {boolean}
 */
export function isGitDirty() {
  try {
    const output = execSync("git status --porcelain", {
      stdio: "pipe",
      encoding: "utf-8",
    });
    return output.trim().length > 0;
  } catch {
    return false; // If git fails, don't block
  }
}

/**
 * Ensure .vibe-fucker/ is in .gitignore.
 * Creates .gitignore if it doesn't exist.
 * Appends the entry if not already present.
 */
export async function ensureGitignore() {
  if (!isGitRepo()) return;

  const gitignorePath = path.resolve(".gitignore");
  const entry = CONFIG_DIR + "/";

  let content = "";

  if (await fs.pathExists(gitignorePath)) {
    content = await fs.readFile(gitignorePath, "utf-8");

    // Check if already present
    const lines = content.split("\n").map((l) => l.trim());
    if (lines.includes(entry) || lines.includes(CONFIG_DIR)) {
      return; // Already ignored
    }
  }

  // Append entry
  const separator = content.length > 0 && !content.endsWith("\n") ? "\n" : "";
  const addition = `${separator}\n# vibe-fucker manifest\n${entry}\n`;

  await fs.appendFile(gitignorePath, addition);
}

/**
 * Get a summary of git state for display.
 * @returns {{isRepo: boolean, isDirty: boolean, branch: string|null}}
 */
export function getGitState() {
  const isRepo = isGitRepo();

  if (!isRepo) {
    return { isRepo: false, isDirty: false, branch: null };
  }

  let branch = null;
  try {
    branch = execSync("git branch --show-current", {
      stdio: "pipe",
      encoding: "utf-8",
    }).trim();
  } catch {
    // Ignore
  }

  return {
    isRepo,
    isDirty: isGitDirty(),
    branch,
  };
}
