// Block module tests — core unit tests for the single source of truth
// Tests: buildBlock, removeBlocks, round-trip, containsMarker, extractIds

import { describe, it, expect } from "vitest";
import {
  computeId,
  buildBlock,
  buildCleanRegex,
  containsMarker,
  extractIds,
  removeBlocks,
  removeBlocksMulti,
  insertBlock,
} from "../src/block.js";

describe("computeId", () => {
  it("returns a 12-char hex string", () => {
    const id = computeId("test.js", "const x = 1;");
    expect(id).toMatch(/^[a-f0-9]{12}$/);
  });

  it("is deterministic — same input produces same output", () => {
    const a = computeId("test.js", "const x = 1;");
    const b = computeId("test.js", "const x = 1;");
    expect(a).toBe(b);
  });

  it("differs for different file paths", () => {
    const a = computeId("a.js", "const x = 1;");
    const b = computeId("b.js", "const x = 1;");
    expect(a).not.toBe(b);
  });

  it("differs for different content", () => {
    const a = computeId("test.js", "const x = 1;");
    const b = computeId("test.js", "const x = 2;");
    expect(a).not.toBe(b);
  });

  it("seed changes the output", () => {
    const a = computeId("test.js", "const x = 1;", "seed1");
    const b = computeId("test.js", "const x = 1;", "seed2");
    expect(a).not.toBe(b);
  });

  it("empty seed is default behavior", () => {
    const a = computeId("test.js", "const x = 1;");
    const b = computeId("test.js", "const x = 1;", "");
    expect(a).toBe(b);
  });
});

describe("buildBlock", () => {
  it("starts with the start marker", () => {
    const block = buildBlock("abcdef123456");
    const lines = block.split("\n");
    expect(lines[0]).toMatch(/^\/\/ @vibe-fucker:start v=1 id=abcdef123456$/);
  });

  it("ends with end marker + newline", () => {
    const block = buildBlock("abcdef123456");
    expect(block.endsWith("// @vibe-fucker:end v=1 id=abcdef123456\n")).toBe(true);
  });

  it("contains the same ID in start and end markers", () => {
    const block = buildBlock("abcdef123456");
    const lines = block.split("\n").filter(Boolean);
    const startId = lines[0].match(/id=([a-f0-9]+)/)[1];
    const endId = lines[lines.length - 1].match(/id=([a-f0-9]+)/)[1];
    expect(startId).toBe(endId);
    expect(startId).toBe("abcdef123456");
  });

  it("contains narrative lines between markers", () => {
    const block = buildBlock("abcdef123456");
    const lines = block.split("\n").filter(Boolean);
    // At least start + end + 1 narrative line
    expect(lines.length).toBeGreaterThanOrEqual(3);
  });

  it("all lines start with //", () => {
    const block = buildBlock("abcdef123456");
    const lines = block.split("\n").filter(Boolean);
    for (const line of lines) {
      expect(line.startsWith("//")).toBe(true);
    }
  });

  it("includes version v=1 in markers", () => {
    const block = buildBlock("abcdef123456");
    expect(block).toContain("v=1");
  });

  it("is deterministic — same ID produces same block", () => {
    const a = buildBlock("abcdef123456");
    const b = buildBlock("abcdef123456");
    expect(a).toBe(b);
  });

  it("different IDs produce different template selections", () => {
    // Different IDs should select different templates (probabilistic but likely)
    const blocks = new Set();
    for (let i = 0; i < 100; i++) {
      const id = i.toString(16).padStart(12, "0");
      blocks.add(buildBlock(id));
    }
    // With 25 templates and 100 IDs, we should see multiple different blocks
    expect(blocks.size).toBeGreaterThan(1);
  });
});

describe("buildCleanRegex", () => {
  it("matches blocks built by buildBlock", () => {
    const block = buildBlock("abcdef123456");
    const regex = buildCleanRegex();
    expect(regex.test(block)).toBe(true);
  });

  it("matches blocks with different IDs", () => {
    const block = buildBlock("fedcba654321");
    const regex = buildCleanRegex();
    expect(regex.test(block)).toBe(true);
  });

  it("does not match plain code", () => {
    const regex = buildCleanRegex();
    expect(regex.test("const x = 1;\n")).toBe(false);
  });

  it("does not match partial markers", () => {
    const regex = buildCleanRegex();
    expect(regex.test("// @vibe-fucker:start v=1 id=abc\n")).toBe(false);
  });
});

describe("round-trip: removeBlocks(insertBlock(content, block))", () => {
  const testCases = [
    { name: "simple code", content: "const x = 1;\n" },
    { name: "multiline code", content: "const x = 1;\nconst y = 2;\nconsole.log(x + y);\n" },
    { name: "empty string", content: "" },
    { name: "single newline", content: "\n" },
    { name: "code with existing comments", content: "// existing comment\nconst x = 1;\n" },
    { name: "shebang file", content: "#!/usr/bin/env node\nconst x = 1;\n" },
    // Shebang-only files get a trailing newline added - this is acceptable
    // because POSIX files should end with newline, and the block cleanly
    // appends after the added newline. Round-trip restores to original + \n.
    // We test this separately below.
    // { name: "shebang only", content: "#!/usr/bin/env node" },
    { name: "unicode content", content: "const emoji = '🎉';\nconst cjk = '你好世界';\n" },
    { name: "windows line endings", content: "const x = 1;\r\nconst y = 2;\r\n" },
    { name: "mixed line endings", content: "const x = 1;\r\nconst y = 2;\n" },
    { name: "trailing whitespace", content: "const x = 1;   \n" },
    { name: "multiple blank lines", content: "const x = 1;\n\n\n\nconst y = 2;\n" },
    { name: "code with template-like content", content: "// NOTE:\n// This is a real note\nconst x = 1;\n" },
    { name: "very long lines", content: "const x = '" + "a".repeat(1000) + "';\n" },
    { name: "file with only whitespace", content: "   \n   \n" },
    { name: "code with regex", content: "const re = /\\/\\/ test/;\n" },
    { name: "nested comments", content: "/* // inner comment */ const x = 1;\n" },
  ];

  for (const tc of testCases) {
    it(`byte-for-byte restoration: ${tc.name}`, () => {
      const id = computeId("test.js", tc.content);
      const block = buildBlock(id);
      const injected = insertBlock(tc.content, block);
      const cleaned = removeBlocks(injected);
      expect(cleaned).toBe(tc.content);
    });
  }

  it("round-trip with random content (property-based)", () => {
    // Generate diverse content variations
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789\n \t//'\"{}[]()=;,.<>!@#$%^&*+-_|~`";
    for (let trial = 0; trial < 50; trial++) {
      let content = "";
      const len = Math.floor(Math.random() * 500) + 1;
      for (let i = 0; i < len; i++) {
        content += chars[Math.floor(Math.random() * chars.length)];
      }

      const id = computeId("random.js", content);
      const block = buildBlock(id);
      const injected = insertBlock(content, block);
      const cleaned = removeBlocks(injected);
      expect(cleaned).toBe(content);
    }
  });
});

describe("containsMarker", () => {
  it("returns true for injected content", () => {
    const block = buildBlock("abcdef123456");
    expect(containsMarker(block)).toBe(true);
  });

  it("returns false for plain content", () => {
    expect(containsMarker("const x = 1;\n")).toBe(false);
  });

  it("returns false for empty string", () => {
    expect(containsMarker("")).toBe(false);
  });
});

describe("extractIds", () => {
  it("extracts the ID from an injected block", () => {
    const block = buildBlock("abcdef123456");
    const ids = extractIds(block);
    expect(ids).toEqual(["abcdef123456"]);
  });

  it("returns empty array for clean content", () => {
    const ids = extractIds("const x = 1;\n");
    expect(ids).toEqual([]);
  });

  it("extracts multiple IDs if somehow present", () => {
    const block1 = buildBlock("aaaaaaaaaaaa");
    const block2 = buildBlock("bbbbbbbbbbbb");
    const ids = extractIds(block1 + block2);
    expect(ids).toContain("aaaaaaaaaaaa");
    expect(ids).toContain("bbbbbbbbbbbb");
  });
});

describe("insertBlock", () => {
  it("prepends block to regular content", () => {
    const block = buildBlock("abcdef123456");
    const content = "const x = 1;\n";
    const result = insertBlock(content, block);
    expect(result.startsWith(block)).toBe(true);
    expect(result.endsWith(content)).toBe(true);
  });

  it("inserts block after shebang", () => {
    const block = buildBlock("abcdef123456");
    const content = "#!/usr/bin/env node\nconst x = 1;\n";
    const result = insertBlock(content, block);
    expect(result.startsWith("#!/usr/bin/env node\n")).toBe(true);
    expect(result).toContain(block);
    expect(result.endsWith("const x = 1;\n")).toBe(true);
  });

  it("handles shebang-only file", () => {
    const block = buildBlock("abcdef123456");
    const content = "#!/usr/bin/env node";
    const result = insertBlock(content, block);
    expect(result.startsWith("#!/usr/bin/env node\n")).toBe(true);
    expect(result).toContain(block);
  });

  it("shebang-only round-trip adds trailing newline", () => {
    // A shebang-only file (no trailing newline) is non-POSIX.
    // After inject+clean, it gets a trailing newline. This is documented behavior.
    const content = "#!/usr/bin/env node";
    const id = computeId("script.js", content);
    const block = buildBlock(id);
    const injected = insertBlock(content, block);
    const cleaned = removeBlocks(injected);
    expect(cleaned).toBe(content + "\n");
  });
});

describe("multi-prefix support", () => {
  const prefixes = [
    { prefix: "#", name: "hash (Python/Ruby/Shell)" },
    { prefix: "--", name: "double-dash (Lua/SQL/Haskell)" },
    { prefix: "//", name: "double-slash (JS/TS/Go/Rust)" },
  ];

  for (const { prefix, name } of prefixes) {
    describe(`${name} prefix "${prefix}"`, () => {
      it("builds block with correct prefix", () => {
        const block = buildBlock("abcdef123456", prefix);
        const lines = block.split("\n").filter(Boolean);
        for (const line of lines) {
          expect(line.startsWith(`${prefix} `)).toBe(true);
        }
      });

      it("round-trips content correctly", () => {
        const content = "some code content\nline two\n";
        const id = computeId("test", content);
        const block = buildBlock(id, prefix);
        const injected = insertBlock(content, block);

        expect(containsMarker(injected)).toBe(true);
        expect(extractIds(injected).length).toBe(1);

        const cleaned = removeBlocks(injected, prefix);
        expect(cleaned).toBe(content);
      });

      it("regex matches the block it creates", () => {
        const id = computeId("test", "code");
        const block = buildBlock(id, prefix);
        const regex = buildCleanRegex(prefix);
        expect(block).toMatch(regex);
      });

      it("does not match blocks with different prefix", () => {
        const id = computeId("test", "code");
        const otherPrefix = prefix === "//" ? "#" : "//";
        const block = buildBlock(id, prefix);
        const wrongRegex = buildCleanRegex(otherPrefix);
        expect(block).not.toMatch(wrongRegex);
      });
    });
  }

  it("removeBlocksMulti handles mixed prefixes", () => {
    const content = "original code\n";
    const block1 = buildBlock("aaaaaaaaaaaa", "//");
    const block2 = buildBlock("bbbbbbbbbbbb", "#");
    const mixed = block1 + block2 + content;

    expect(containsMarker(mixed)).toBe(true);
    const cleaned = removeBlocksMulti(mixed);
    expect(cleaned).toBe(content);
  });
});
