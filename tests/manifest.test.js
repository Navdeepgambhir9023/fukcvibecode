// Manifest tests — state tracking, integrity verification

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs-extra";
import path from "path";
import os from "os";
import {
  contentHash,
  loadManifest,
  saveManifest,
  addEntry,
  removeEntry,
  hasEntry,
  getEntry,
  getTrackedFiles,
  getEntryCount,
  initManifest,
  verifyManifest,
} from "../src/manifest.js";

let tmpDir;
let originalCwd;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "vf-manifest-"));
  originalCwd = process.cwd();
  process.chdir(tmpDir);
});

afterEach(async () => {
  process.chdir(originalCwd);
  await fs.remove(tmpDir);
});

describe("contentHash", () => {
  it("returns a hex string", () => {
    expect(contentHash("hello")).toMatch(/^[a-f0-9]{64}$/);
  });

  it("is deterministic", () => {
    expect(contentHash("test")).toBe(contentHash("test"));
  });

  it("differs for different content", () => {
    expect(contentHash("a")).not.toBe(contentHash("b"));
  });
});

describe("initManifest", () => {
  it("creates a new manifest when none exists", async () => {
    const manifest = await initManifest();
    expect(manifest.version).toBe(1);
    expect(manifest.entries).toEqual({});
    expect(manifest.toolVersion).toBeDefined();
  });

  it("stores seed", async () => {
    const manifest = await initManifest("myseed");
    expect(manifest.seed).toBe("myseed");
  });

  it("loads existing manifest", async () => {
    const m1 = await initManifest();
    addEntry(m1, "test.js", "abc123", "pre", "post");
    await saveManifest(m1);

    const m2 = await initManifest();
    expect(hasEntry(m2, "test.js")).toBe(true);
  });
});

describe("manifest CRUD operations", () => {
  it("addEntry + hasEntry + getEntry", async () => {
    const manifest = await initManifest();
    addEntry(manifest, "test.js", "abc123def456", "prehash", "posthash");

    expect(hasEntry(manifest, "test.js")).toBe(true);
    expect(hasEntry(manifest, "other.js")).toBe(false);

    const entry = getEntry(manifest, "test.js");
    expect(entry.filePath).toBe("test.js");
    expect(entry.injectionId).toBe("abc123def456");
    expect(entry.preHash).toBe("prehash");
    expect(entry.postHash).toBe("posthash");
    expect(entry.markerVersion).toBe(1);
    expect(entry.timestamp).toBeDefined();
  });

  it("removeEntry", async () => {
    const manifest = await initManifest();
    addEntry(manifest, "test.js", "abc123", "pre", "post");
    expect(hasEntry(manifest, "test.js")).toBe(true);

    removeEntry(manifest, "test.js");
    expect(hasEntry(manifest, "test.js")).toBe(false);
  });

  it("getTrackedFiles", async () => {
    const manifest = await initManifest();
    addEntry(manifest, "a.js", "id1", "pre1", "post1");
    addEntry(manifest, "b.js", "id2", "pre2", "post2");

    const files = getTrackedFiles(manifest);
    expect(files).toContain("a.js");
    expect(files).toContain("b.js");
    expect(files.length).toBe(2);
  });

  it("getEntryCount", async () => {
    const manifest = await initManifest();
    expect(getEntryCount(manifest)).toBe(0);
    addEntry(manifest, "a.js", "id1", "pre1", "post1");
    expect(getEntryCount(manifest)).toBe(1);
  });
});

describe("saveManifest + loadManifest round-trip", () => {
  it("survives save/load cycle", async () => {
    const m1 = await initManifest("seed123");
    addEntry(m1, "test.js", "abc123def456", "prehash", "posthash");
    await saveManifest(m1);

    const m2 = await loadManifest();
    expect(m2.version).toBe(1);
    expect(m2.seed).toBe("seed123");
    expect(hasEntry(m2, "test.js")).toBe(true);
    const entry = getEntry(m2, "test.js");
    expect(entry.injectionId).toBe("abc123def456");
  });

  it("updates the updatedAt timestamp on save", async () => {
    const m1 = await initManifest();
    const t1 = m1.updatedAt;

    // Small delay
    await new Promise((r) => setTimeout(r, 10));
    await saveManifest(m1);

    const m2 = await loadManifest();
    expect(m2.updatedAt).not.toBe(t1);
  });
});

describe("loadManifest error handling", () => {
  it("returns null when no manifest exists", async () => {
    const manifest = await loadManifest();
    expect(manifest).toBeNull();
  });

  it("throws on corrupted manifest", async () => {
    await fs.ensureDir(".vibe-fucker");
    await fs.writeFile(".vibe-fucker/manifest.json", "not json{{{", "utf-8");
    await expect(loadManifest()).rejects.toThrow("Corrupted manifest");
  });

  it("throws on manifest missing required fields", async () => {
    await fs.ensureDir(".vibe-fucker");
    await fs.writeFile(
      ".vibe-fucker/manifest.json",
      JSON.stringify({ foo: "bar" }),
      "utf-8"
    );
    await expect(loadManifest()).rejects.toThrow("missing required fields");
  });
});

describe("verifyManifest", () => {
  it("reports intact files", async () => {
    const content = "const x = 1;\n";
    await fs.writeFile("test.js", content, "utf-8");

    const manifest = await initManifest();
    const hash = contentHash(content);
    addEntry(manifest, "test.js", "abc123", "pre", hash);

    const report = await verifyManifest(manifest);
    expect(report.intact).toBe(1);
    expect(report.modified.length).toBe(0);
    expect(report.missing.length).toBe(0);
  });

  it("reports modified files", async () => {
    await fs.writeFile("test.js", "original\n", "utf-8");

    const manifest = await initManifest();
    addEntry(manifest, "test.js", "abc123", "pre", contentHash("different\n"));

    const report = await verifyManifest(manifest);
    expect(report.modified).toContain("test.js");
  });

  it("reports missing files", async () => {
    const manifest = await initManifest();
    addEntry(manifest, "deleted.js", "abc123", "pre", "post");

    const report = await verifyManifest(manifest);
    expect(report.missing).toContain("deleted.js");
  });
});
