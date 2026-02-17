// Unit tests for scan.js, config.js, and git.js

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs-extra";
import path from "path";
import os from "os";
import { scanFiles, clearScanCache } from "../src/scan.js";
import { loadConfig, getCommentPrefix } from "../src/config.js";

let tmpDir;
let originalCwd;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "vf-unit-"));
  originalCwd = process.cwd();
  process.chdir(tmpDir);
  clearScanCache();
});

afterEach(async () => {
  process.chdir(originalCwd);
  await fs.remove(tmpDir);
});

async function makeFiles(files) {
  for (const [name, content] of Object.entries(files)) {
    const filePath = path.join(tmpDir, name);
    await fs.ensureDir(path.dirname(filePath));
    await fs.writeFile(filePath, content);
  }
}

// ───── scan.js ─────

describe("scanFiles", () => {
  it("finds JS files matching default patterns", async () => {
    await makeFiles({
      "index.js": "const a = 1;",
      "utils.ts": "export const b = 2;",
    });
    const config = await loadConfig();
    const files = await scanFiles(config);
    expect(files).toContain("index.js");
    expect(files).toContain("utils.ts");
  });

  it("skips binary files (null bytes)", async () => {
    // Binary file with null byte
    const binaryContent = Buffer.from([0x48, 0x65, 0x6c, 0x00, 0x6f]);
    const filePath = path.join(tmpDir, "binary.js");
    await fs.writeFile(filePath, binaryContent);

    const config = await loadConfig();
    const files = await scanFiles(config);
    expect(files).not.toContain("binary.js");
  });

  it("skips empty files", async () => {
    await makeFiles({ "empty.js": "" });
    const config = await loadConfig();
    const files = await scanFiles(config);
    expect(files).not.toContain("empty.js");
  });

  it("uses session cache for subsequent calls", async () => {
    await makeFiles({ "a.js": "const a = 1;" });
    const config = await loadConfig();

    const first = await scanFiles(config);
    // Add another file after first scan
    await makeFiles({ "b.js": "const b = 2;" });
    const second = await scanFiles(config);

    // Second call should return cached result (without b.js)
    expect(first).toEqual(second);
  });

  it("noCache bypasses session cache", async () => {
    await makeFiles({ "a.js": "const a = 1;" });
    const config = await loadConfig();

    await scanFiles(config); // populate cache
    await makeFiles({ "b.js": "const b = 2;" });

    const fresh = await scanFiles(config, { noCache: true });
    expect(fresh).toContain("b.js");
  });

  it("calls onScanProgress callback", async () => {
    await makeFiles({ "a.js": "const a = 1;", "b.js": "const b = 2;" });
    const config = await loadConfig();

    let progressCount = null;
    await scanFiles(config, {
      onScanProgress: (count) => {
        progressCount = count;
      },
    });

    expect(progressCount).toBeGreaterThanOrEqual(2);
  });

  it("respects maxFileSize", async () => {
    await makeFiles({
      "small.js": "x",
      "large.js": "x".repeat(200),
    });
    const config = await loadConfig();
    config.maxFileSize = 100;
    clearScanCache();

    const files = await scanFiles(config, { noCache: true });
    expect(files).toContain("small.js");
    expect(files).not.toContain("large.js");
  });

  it("skips files matching ignore patterns", async () => {
    await makeFiles({
      "src/app.js": "const a = 1;",
      "node_modules/dep/index.js": "module.exports = {};",
    });
    const config = await loadConfig();
    const files = await scanFiles(config);
    expect(files.some((f) => f.includes("node_modules"))).toBe(false);
  });

  it("finds Python files with default patterns", async () => {
    await makeFiles({ "script.py": "print('hello')" });
    const config = await loadConfig();
    const files = await scanFiles(config);
    expect(files).toContain("script.py");
  });

  it("finds Go files with default patterns", async () => {
    await makeFiles({ "main.go": "package main" });
    const config = await loadConfig();
    const files = await scanFiles(config);
    expect(files).toContain("main.go");
  });
});

// ───── config.js ─────

describe("loadConfig", () => {
  it("returns defaults when no config file exists", async () => {
    const config = await loadConfig();
    expect(config.patterns).toBeDefined();
    expect(config.ignore).toBeDefined();
    expect(config.maxFileSize).toBeGreaterThan(0);
    expect(config.concurrency).toBeGreaterThan(0);
    expect(config.commentPrefix).toBe("//");
  });

  it("merges user config with defaults", async () => {
    await fs.writeFile(
      path.join(tmpDir, ".vibefucker.json"),
      JSON.stringify({ seed: "test-seed", concurrency: 2 })
    );

    const config = await loadConfig();
    expect(config.seed).toBe("test-seed");
    expect(config.concurrency).toBe(2);
    // Defaults should still be present
    expect(config.patterns).toBeDefined();
    expect(config.commentPrefix).toBe("//");
  });

  it("user patterns replace default patterns", async () => {
    await fs.writeFile(
      path.join(tmpDir, ".vibefucker.json"),
      JSON.stringify({ patterns: ["**/*.custom"] })
    );

    const config = await loadConfig();
    expect(config.patterns).toEqual(["**/*.custom"]);
  });

  it("user ignore extends default ignore", async () => {
    await fs.writeFile(
      path.join(tmpDir, ".vibefucker.json"),
      JSON.stringify({ ignore: ["custom_dir/**"] })
    );

    const config = await loadConfig();
    expect(config.ignore).toContain("custom_dir/**");
    // Default ignore should still be present
    expect(config.ignore.some((p) => p.includes("node_modules"))).toBe(true);
  });

  it("throws for invalid JSON config", async () => {
    await fs.writeFile(path.join(tmpDir, ".vibefucker.json"), "not valid json");
    await expect(loadConfig()).rejects.toThrow("Failed to parse config file");
  });

  it("throws when explicit config path does not exist", async () => {
    await expect(loadConfig("/nonexistent/config.json")).rejects.toThrow(
      "Config file not found"
    );
  });

  it("accepts explicit config path", async () => {
    const customPath = path.join(tmpDir, "custom.json");
    await fs.writeFile(customPath, JSON.stringify({ seed: "custom" }));

    const config = await loadConfig(customPath);
    expect(config.seed).toBe("custom");
  });

  it("commentPrefixMap overrides built-in map", async () => {
    await fs.writeFile(
      path.join(tmpDir, ".vibefucker.json"),
      JSON.stringify({ commentPrefixMap: { ".py": "//" } })
    );

    const config = await loadConfig();
    expect(config.commentPrefixMap[".py"]).toBe("//");
  });
});

describe("getCommentPrefix", () => {
  it("returns // for .js files", async () => {
    const config = await loadConfig();
    expect(getCommentPrefix("app.js", config)).toBe("//");
  });

  it("returns # for .py files", async () => {
    const config = await loadConfig();
    expect(getCommentPrefix("app.py", config)).toBe("#");
  });

  it("returns -- for .lua files", async () => {
    const config = await loadConfig();
    expect(getCommentPrefix("game.lua", config)).toBe("--");
  });

  it("returns -- for .sql files", async () => {
    const config = await loadConfig();
    expect(getCommentPrefix("query.sql", config)).toBe("--");
  });

  it("uses user override map over built-in", async () => {
    await fs.writeFile(
      path.join(tmpDir, ".vibefucker.json"),
      JSON.stringify({ commentPrefixMap: { ".py": ";;;" } })
    );

    const config = await loadConfig();
    expect(getCommentPrefix("script.py", config)).toBe(";;;");
  });

  it("falls back to config.commentPrefix for unknown extensions", async () => {
    const config = await loadConfig();
    expect(getCommentPrefix("file.xyz", config)).toBe("//");
  });

  it("handles files with no extension", async () => {
    const config = await loadConfig();
    // Should fall back to default prefix
    expect(getCommentPrefix("Makefile", config)).toBe("//");
  });

  it("is case-insensitive for extensions", async () => {
    const config = await loadConfig();
    expect(getCommentPrefix("App.JS", config)).toBe("//");
    expect(getCommentPrefix("App.PY", config)).toBe("#");
  });
});
