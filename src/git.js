// Git safety utilities (Decision 13A, Phase 5)

import { exec as execCb } from "child_process";
import { promisify } from "util";
import fs from "fs-extra";
import path from "path";
import { CONFIG_DIR } from "./constants.js";

const exec = promisify(execCb);

/**
 * Check if the current directory is inside a git repository.
 * @returns {Promise<boolean>}
 */
export async function isGitRepo() {
  try {
    await exec("git rev-parse --is-inside-work-tree", { encoding: "utf-8" });
    return true;
  } catch {
    return false;
  }
}

/**
 * Check if the git working tree is dirty (uncommitted changes).
 * @returns {Promise<boolean>}
 */
export async function isGitDirty() {
  try {
    const { stdout } = await exec("git status --porcelain", { encoding: "utf-8" });
    return stdout.trim().length > 0;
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
  if (!(await isGitRepo())) return;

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
