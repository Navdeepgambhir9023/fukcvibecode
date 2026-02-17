// Atomic write tests

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs-extra";
import path from "path";
import os from "os";
import { atomicWrite } from "../src/atomic.js";

let tmpDir;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "vf-atomic-"));
});

afterEach(async () => {
  await fs.remove(tmpDir);
});

describe("atomicWrite", () => {
  it("creates a new file", async () => {
    const filePath = path.join(tmpDir, "test.txt");
    await atomicWrite(filePath, "hello world");
    const content = await fs.readFile(filePath, "utf-8");
    expect(content).toBe("hello world");
  });

  it("overwrites existing file", async () => {
    const filePath = path.join(tmpDir, "test.txt");
    await fs.writeFile(filePath, "original", "utf-8");
    await atomicWrite(filePath, "updated");
    const content = await fs.readFile(filePath, "utf-8");
    expect(content).toBe("updated");
  });

  it("preserves content byte-for-byte", async () => {
    const filePath = path.join(tmpDir, "test.txt");
    const original = "line1\nline2\n\ttabbed\n";
    await atomicWrite(filePath, original);
    const content = await fs.readFile(filePath, "utf-8");
    expect(content).toBe(original);
  });

  it("handles unicode content", async () => {
    const filePath = path.join(tmpDir, "unicode.txt");
    const content = "const emoji = '🎉';\nconst cjk = '你好';\n";
    await atomicWrite(filePath, content);
    const result = await fs.readFile(filePath, "utf-8");
    expect(result).toBe(content);
  });

  it("does not leave temp files on success", async () => {
    const filePath = path.join(tmpDir, "test.txt");
    await atomicWrite(filePath, "content");
    const files = await fs.readdir(tmpDir);
    expect(files).toEqual(["test.txt"]);
  });

  it("throws on write to non-existent directory", async () => {
    const filePath = path.join(tmpDir, "nonexistent", "deep", "test.txt");
    await expect(atomicWrite(filePath, "content")).rejects.toThrow();
  });
});
