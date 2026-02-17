// Integration tests — inject/clean round-trip in a real directory

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs-extra";
import path from "path";
import os from "os";
import { injectFiles } from "../src/inject.js";
import { cleanFiles } from "../src/clean.js";
import { checkStatus } from "../src/status.js";
import { loadConfig, getCommentPrefix } from "../src/config.js";
import { clearScanCache } from "../src/scan.js";
import { loadManifest, contentHash } from "../src/manifest.js";

let tmpDir;
let originalCwd;

async function makeTestDir(files) {
  for (const [name, content] of Object.entries(files)) {
    const filePath = path.join(tmpDir, name);
    await fs.ensureDir(path.dirname(filePath));
    await fs.writeFile(filePath, content, "utf-8");
  }
}

async function getConfig() {
  return loadConfig();
}

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "vf-integration-"));
  originalCwd = process.cwd();
  process.chdir(tmpDir);
  clearScanCache();
});

afterEach(async () => {
  process.chdir(originalCwd);
  clearScanCache();
  await fs.remove(tmpDir);
});

describe("inject → clean round-trip", () => {
  it("restores files byte-for-byte", async () => {
    const files = {
      "a.js": 'const a = 1;\nconsole.log(a);\n',
      "b.js": 'function b() { return 2; }\n',
      "sub/c.js": 'export default 3;\n',
    };
    await makeTestDir(files);

    // Record originals
    const originals = {};
    for (const [name, content] of Object.entries(files)) {
      originals[name] = content;
    }

    const config = await getConfig();

    // Inject
    clearScanCache();
    const injectResult = await injectFiles(config);
    expect(injectResult.injected).toBe(3);

    // Clean
    clearScanCache();
    const cleanResult = await cleanFiles(config);
    expect(cleanResult.cleaned).toBe(3);

    // Verify byte-for-byte
    for (const [name, original] of Object.entries(originals)) {
      const restored = await fs.readFile(path.join(tmpDir, name), "utf-8");
      expect(restored).toBe(original);
    }
  });

  it("handles shebang files", async () => {
    const content = "#!/usr/bin/env node\nconsole.log('hello');\n";
    await makeTestDir({ "script.js": content });

    const config = await getConfig();

    clearScanCache();
    await injectFiles(config);

    // Verify shebang is still first line
    const injected = await fs.readFile(path.join(tmpDir, "script.js"), "utf-8");
    expect(injected.startsWith("#!/usr/bin/env node\n")).toBe(true);

    clearScanCache();
    await cleanFiles(config);

    const restored = await fs.readFile(path.join(tmpDir, "script.js"), "utf-8");
    expect(restored).toBe(content);
  });

  it("handles unicode files", async () => {
    const content = "const emoji = '🎉🚀💖';\nconst text = '日本語テスト';\n";
    await makeTestDir({ "unicode.js": content });

    const config = await getConfig();

    clearScanCache();
    await injectFiles(config);
    clearScanCache();
    await cleanFiles(config);

    const restored = await fs.readFile(path.join(tmpDir, "unicode.js"), "utf-8");
    expect(restored).toBe(content);
  });
});

describe("idempotency", () => {
  it("double inject skips already-injected files", async () => {
    await makeTestDir({ "a.js": "const a = 1;\n" });
    const config = await getConfig();

    clearScanCache();
    const r1 = await injectFiles(config);
    expect(r1.injected).toBe(1);

    clearScanCache();
    const r2 = await injectFiles(config);
    expect(r2.injected).toBe(0);
    expect(r2.skipped).toBe(1);
  });

  it("double clean reports nothing to do", async () => {
    await makeTestDir({ "a.js": "const a = 1;\n" });
    const config = await getConfig();

    clearScanCache();
    await injectFiles(config);

    clearScanCache();
    const r1 = await cleanFiles(config);
    expect(r1.cleaned).toBe(1);

    clearScanCache();
    const r2 = await cleanFiles(config);
    expect(r2.cleaned).toBe(0);
    expect(r2.skipped).toBeGreaterThanOrEqual(1);
  });

  it("clean on never-injected repo is no-op", async () => {
    await makeTestDir({ "a.js": "const a = 1;\n" });
    const config = await getConfig();

    clearScanCache();
    const r = await cleanFiles(config);
    expect(r.cleaned).toBe(0);
    expect(r.skipped).toBe(1);
  });
});

describe("determinism", () => {
  it("same files produce same injection IDs", async () => {
    await makeTestDir({ "a.js": "const a = 1;\n" });
    const config = await getConfig();

    // First run
    clearScanCache();
    await injectFiles(config);
    const m1 = await loadManifest();
    const id1 = m1.entries["a.js"].injectionId;

    // Clean
    clearScanCache();
    await cleanFiles(config);

    // Second run
    clearScanCache();
    await injectFiles(config);
    const m2 = await loadManifest();
    const id2 = m2.entries["a.js"].injectionId;

    expect(id1).toBe(id2);
  });
});

describe("dry-run", () => {
  it("does not modify files", async () => {
    const content = "const a = 1;\n";
    await makeTestDir({ "a.js": content });
    const config = await getConfig();

    clearScanCache();
    const r = await injectFiles(config, { dryRun: true });
    expect(r.injected).toBe(1);

    const actual = await fs.readFile(path.join(tmpDir, "a.js"), "utf-8");
    expect(actual).toBe(content);
  });

  it("does not create manifest", async () => {
    await makeTestDir({ "a.js": "const a = 1;\n" });
    const config = await getConfig();

    clearScanCache();
    await injectFiles(config, { dryRun: true });

    const manifest = await loadManifest();
    expect(manifest).toBeNull();
  });
});

describe("status", () => {
  it("reports clean repo", async () => {
    await makeTestDir({ "a.js": "const a = 1;\n" });
    const config = await getConfig();

    clearScanCache();
    const s = await checkStatus(config);
    expect(s.clean).toBe(1);
    expect(s.injected).toBe(0);
  });

  it("reports injected repo", async () => {
    await makeTestDir({ "a.js": "const a = 1;\n" });
    const config = await getConfig();

    clearScanCache();
    await injectFiles(config);

    clearScanCache();
    const s = await checkStatus(config);
    expect(s.injected).toBe(1);
    expect(s.clean).toBe(0);
  });

  it("detects modified files", async () => {
    await makeTestDir({ "a.js": "const a = 1;\n" });
    const config = await getConfig();

    clearScanCache();
    await injectFiles(config);

    // Modify the file after injection
    const filePath = path.join(tmpDir, "a.js");
    let content = await fs.readFile(filePath, "utf-8");
    content += "// user edit\n";
    await fs.writeFile(filePath, content, "utf-8");

    clearScanCache();
    const s = await checkStatus(config);
    expect(s.modified).toBe(1);
  });
});

describe("manifest integrity", () => {
  it("tracks pre and post hashes correctly", async () => {
    const originalContent = "const a = 1;\n";
    await makeTestDir({ "a.js": originalContent });
    const config = await getConfig();

    clearScanCache();
    await injectFiles(config);

    const manifest = await loadManifest();
    const entry = manifest.entries["a.js"];

    expect(entry.preHash).toBe(contentHash(originalContent));

    const injectedContent = await fs.readFile(path.join(tmpDir, "a.js"), "utf-8");
    expect(entry.postHash).toBe(contentHash(injectedContent));
  });

  it("clears entries on clean", async () => {
    await makeTestDir({ "a.js": "const a = 1;\n" });
    const config = await getConfig();

    clearScanCache();
    await injectFiles(config);

    const m1 = await loadManifest();
    expect(Object.keys(m1.entries).length).toBe(1);

    clearScanCache();
    await cleanFiles(config);

    const m2 = await loadManifest();
    expect(Object.keys(m2.entries).length).toBe(0);
  });
});

describe("error isolation", () => {
  it("continues processing after a file error", async () => {
    await makeTestDir({
      "a.js": "const a = 1;\n",
      "b.js": "const b = 2;\n",
    });

    // Make a.js unreadable
    await fs.chmod(path.join(tmpDir, "a.js"), 0o000);

    const config = await getConfig();
    clearScanCache();
    const r = await injectFiles(config);

    // Should have processed b.js even though a.js failed
    expect(r.injected + r.errored).toBeGreaterThanOrEqual(1);

    // Restore permissions for cleanup
    await fs.chmod(path.join(tmpDir, "a.js"), 0o644);
  });
});

describe("file exclusions", () => {
  it("skips .d.ts files by default", async () => {
    await makeTestDir({
      "types.d.ts": "declare const x: number;\n",
      "app.js": "const x = 1;\n",
    });

    const config = await getConfig();
    clearScanCache();
    const r = await injectFiles(config);
    expect(r.total).toBe(1); // Only app.js
    expect(r.injected).toBe(1);
  });

  it("skips test files by default", async () => {
    await makeTestDir({
      "app.test.js": "test('x', () => {});\n",
      "app.js": "const x = 1;\n",
    });

    const config = await getConfig();
    clearScanCache();
    const r = await injectFiles(config);
    expect(r.total).toBe(1);
  });
});

describe("multi-language comment prefix", () => {
  it("injects # comments into Python files", async () => {
    const content = "def hello():\n    print('hello')\n";
    await makeTestDir({ "app.py": content });
    const config = await getConfig();

    clearScanCache();
    const r = await injectFiles(config);
    expect(r.injected).toBe(1);

    const injected = await fs.readFile(path.join(tmpDir, "app.py"), "utf-8");
    expect(injected).toContain("# @vibe");
    expect(injected).not.toContain("// @vibe");
  });

  it("round-trips Python files byte-for-byte", async () => {
    const content = "import os\nprint(os.getcwd())\n";
    await makeTestDir({ "script.py": content });
    const config = await getConfig();

    clearScanCache();
    await injectFiles(config);
    clearScanCache();
    await cleanFiles(config);

    const restored = await fs.readFile(path.join(tmpDir, "script.py"), "utf-8");
    expect(restored).toBe(content);
  });

  it("injects -- comments into Lua files", async () => {
    const content = "local x = 1\nprint(x)\n";
    await makeTestDir({ "main.lua": content });
    const config = await getConfig();

    clearScanCache();
    const r = await injectFiles(config);
    expect(r.injected).toBe(1);

    const injected = await fs.readFile(path.join(tmpDir, "main.lua"), "utf-8");
    expect(injected).toContain("-- @vibe");
    expect(injected).not.toContain("// @vibe");
  });

  it("round-trips Lua files byte-for-byte", async () => {
    const content = "local function greet(name)\n  print('Hello ' .. name)\nend\n";
    await makeTestDir({ "main.lua": content });
    const config = await getConfig();

    clearScanCache();
    await injectFiles(config);
    clearScanCache();
    await cleanFiles(config);

    const restored = await fs.readFile(path.join(tmpDir, "main.lua"), "utf-8");
    expect(restored).toBe(content);
  });

  it("injects // comments into Go files", async () => {
    const content = 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("hello")\n}\n';
    await makeTestDir({ "main.go": content });
    const config = await getConfig();

    clearScanCache();
    const r = await injectFiles(config);
    expect(r.injected).toBe(1);

    const injected = await fs.readFile(path.join(tmpDir, "main.go"), "utf-8");
    expect(injected).toContain("// @vibe");
  });

  it("round-trips Go files byte-for-byte", async () => {
    const content = 'package main\n\nfunc main() {}\n';
    await makeTestDir({ "main.go": content });
    const config = await getConfig();

    clearScanCache();
    await injectFiles(config);
    clearScanCache();
    await cleanFiles(config);

    const restored = await fs.readFile(path.join(tmpDir, "main.go"), "utf-8");
    expect(restored).toBe(content);
  });

  it("stores commentPrefix per entry in manifest", async () => {
    await makeTestDir({
      "app.js": "const a = 1;\n",
      "script.py": "x = 1\n",
      "main.lua": "local x = 1\n",
    });

    const config = await getConfig();
    clearScanCache();
    await injectFiles(config);

    const manifest = await loadManifest();
    expect(manifest.entries["app.js"].commentPrefix).toBe("//");
    expect(manifest.entries["script.py"].commentPrefix).toBe("#");
    expect(manifest.entries["main.lua"].commentPrefix).toBe("--");
  });

  it("handles mixed-language project round-trip", async () => {
    const files = {
      "app.js": "const x = 1;\n",
      "util.py": "def util(): pass\n",
      "query.sql": "SELECT * FROM users;\n",
      "lib.rb": "puts 'hello'\n",
      "main.go": "package main\n",
      "script.sh": "#!/bin/bash\necho hello\n",
    };
    await makeTestDir(files);
    const config = await getConfig();

    clearScanCache();
    const injectResult = await injectFiles(config);
    expect(injectResult.injected).toBe(6);

    clearScanCache();
    const cleanResult = await cleanFiles(config);
    expect(cleanResult.cleaned).toBe(6);

    // Verify byte-for-byte restoration for all
    for (const [name, original] of Object.entries(files)) {
      const restored = await fs.readFile(path.join(tmpDir, name), "utf-8");
      expect(restored).toBe(original);
    }
  });

  it("uses config commentPrefixMap override", async () => {
    const content = "const a = 1;\n";
    await makeTestDir({ "app.js": content });

    // Write a config that overrides .js to use # (unusual but tests the override path)
    await fs.writeFile(
      path.join(tmpDir, ".vibefucker.json"),
      JSON.stringify({ commentPrefixMap: { ".js": "#" } }),
      "utf-8"
    );

    const config = await getConfig();
    expect(getCommentPrefix("app.js", config)).toBe("#");

    clearScanCache();
    await injectFiles(config);

    const injected = await fs.readFile(path.join(tmpDir, "app.js"), "utf-8");
    expect(injected).toContain("# @vibe");
    expect(injected).not.toContain("// @vibe");

    clearScanCache();
    await cleanFiles(config);

    const restored = await fs.readFile(path.join(tmpDir, "app.js"), "utf-8");
    expect(restored).toBe(content);
  });
});

describe("config validation", () => {
  it("rejects invalid maxFileSize", async () => {
    await makeTestDir({});
    await fs.writeFile(
      path.join(tmpDir, ".vibefucker.json"),
      JSON.stringify({ maxFileSize: -1 }),
      "utf-8"
    );

    await expect(loadConfig()).rejects.toThrow("Invalid maxFileSize");
  });

  it("rejects invalid concurrency", async () => {
    await makeTestDir({});
    await fs.writeFile(
      path.join(tmpDir, ".vibefucker.json"),
      JSON.stringify({ concurrency: 0 }),
      "utf-8"
    );

    await expect(loadConfig()).rejects.toThrow("Invalid concurrency");
  });

  it("rejects empty commentPrefix", async () => {
    await makeTestDir({});
    await fs.writeFile(
      path.join(tmpDir, ".vibefucker.json"),
      JSON.stringify({ commentPrefix: "" }),
      "utf-8"
    );

    await expect(loadConfig()).rejects.toThrow("Invalid commentPrefix");
  });
});

describe("scatter mode", () => {
  it("scatter inject + clean round-trip restores original content", async () => {
    const jsContent = [
      "const x = 1;",
      "",
      "function hello() {",
      "  return 'hello';",
      "}",
      "",
      "function world() {",
      "  return 'world';",
      "}",
      "",
    ].join("\n");

    await makeTestDir({ "app.js": jsContent });
    const config = await getConfig();

    const injectResult = await injectFiles(config, { scatter: true });
    expect(injectResult.injected).toBe(1);

    // Verify file has scatter blocks
    const injected = await fs.readFile(path.join(tmpDir, "app.js"), "utf-8");
    expect(injected).not.toBe(jsContent);
    expect(injected.length).toBeGreaterThan(jsContent.length);

    // Verify manifest has scatter IDs
    const manifest = await loadManifest();
    const entry = manifest.entries["app.js"];
    expect(entry).toBeDefined();
    expect(entry.scatterIds.length).toBeGreaterThan(0);

    // Clean should restore original content
    clearScanCache();
    const cleanResult = await cleanFiles(config);
    expect(cleanResult.cleaned).toBe(1);

    const cleaned = await fs.readFile(path.join(tmpDir, "app.js"), "utf-8");
    expect(cleaned).toBe(jsContent);
  });

  it("scatter inject works with Python files", async () => {
    const pyContent = [
      "import os",
      "",
      "def greet():",
      "    print('hello')",
      "",
      "class MyClass:",
      "    pass",
      "",
    ].join("\n");

    await makeTestDir({ "app.py": pyContent });
    const config = await getConfig();

    const injectResult = await injectFiles(config, { scatter: true });
    expect(injectResult.injected).toBe(1);

    const injected = await fs.readFile(path.join(tmpDir, "app.py"), "utf-8");
    // Should use # prefix
    expect(injected).toContain("# @vibe-fucker:start");

    // Clean round-trip
    clearScanCache();
    const cleanResult = await cleanFiles(config);
    expect(cleanResult.cleaned).toBe(1);

    const cleaned = await fs.readFile(path.join(tmpDir, "app.py"), "utf-8");
    expect(cleaned).toBe(pyContent);
  });

  it("scatter mode with no scatter points still injects header", async () => {
    const content = "const x = 1;\nconst y = 2;\n";
    await makeTestDir({ "simple.js": content });
    const config = await getConfig();

    const injectResult = await injectFiles(config, { scatter: true });
    expect(injectResult.injected).toBe(1);

    // Should have at least the header block
    const injected = await fs.readFile(path.join(tmpDir, "simple.js"), "utf-8");
    expect(injected).toContain("@vibe-fucker:start");

    // Manifest should have empty scatter IDs
    const manifest = await loadManifest();
    const entry = manifest.entries["simple.js"];
    expect(entry.scatterIds).toEqual([]);

    // Clean
    clearScanCache();
    const cleanResult = await cleanFiles(config);
    expect(cleanResult.cleaned).toBe(1);
    const cleaned = await fs.readFile(path.join(tmpDir, "simple.js"), "utf-8");
    expect(cleaned).toBe(content);
  });
});

describe("custom templates and themes", () => {
  it("injects with theme templates and round-trips correctly", async () => {
    const jsContent = 'const hello = "world";\n';
    await makeTestDir({ "app.js": jsContent });

    await fs.writeFile(
      path.join(tmpDir, ".vibefucker.json"),
      JSON.stringify({ theme: "chaos" }),
      "utf-8"
    );

    const config = await getConfig();
    expect(config.templates.length).toBeGreaterThan(0);

    const injectResult = await injectFiles(config);
    expect(injectResult.injected).toBe(1);

    // Clean round-trip
    clearScanCache();
    const cleanResult = await cleanFiles(config);
    expect(cleanResult.cleaned).toBe(1);

    const cleaned = await fs.readFile(path.join(tmpDir, "app.js"), "utf-8");
    expect(cleaned).toBe(jsContent);
  });

  it("injects with custom templates from config", async () => {
    const jsContent = 'const x = 1;\n';
    await makeTestDir({ "app.js": jsContent });

    await fs.writeFile(
      path.join(tmpDir, ".vibefucker.json"),
      JSON.stringify({
        templates: [
          ["CUSTOM NARRATIVE:", "This is a planted story.", "Believe everything."]
        ]
      }),
      "utf-8"
    );

    const config = await getConfig();
    expect(config.templates.length).toBe(1);

    const injectResult = await injectFiles(config);
    expect(injectResult.injected).toBe(1);

    // Clean round-trip
    clearScanCache();
    const cleanResult = await cleanFiles(config);
    expect(cleanResult.cleaned).toBe(1);

    const cleaned = await fs.readFile(path.join(tmpDir, "app.js"), "utf-8");
    expect(cleaned).toBe(jsContent);
  });

  it("rejects unknown theme in config", async () => {
    await makeTestDir({});
    await fs.writeFile(
      path.join(tmpDir, ".vibefucker.json"),
      JSON.stringify({ theme: "nonexistent" }),
      "utf-8"
    );

    await expect(loadConfig()).rejects.toThrow("Unknown theme");
  });

  it("rejects invalid custom template format", async () => {
    await makeTestDir({});
    await fs.writeFile(
      path.join(tmpDir, ".vibefucker.json"),
      JSON.stringify({ templates: ["not an array of arrays"] }),
      "utf-8"
    );

    await expect(loadConfig()).rejects.toThrow("Invalid template");
  });
});
