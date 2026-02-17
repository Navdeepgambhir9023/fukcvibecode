// CLI E2E tests — spawn the actual CLI binary and verify behavior

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs-extra";
import path from "path";
import os from "os";
import { execFile } from "child_process";
import { promisify } from "util";

const exec = promisify(execFile);

let tmpDir;
const CLI_PATH = path.resolve("src/cli.js");

async function runCli(args, cwd) {
  try {
    const { stdout, stderr } = await exec("node", [CLI_PATH, ...args], {
      cwd,
      timeout: 15000,
      env: { ...process.env, NO_COLOR: "1" },
    });
    return { stdout, stderr, exitCode: 0 };
  } catch (err) {
    return {
      stdout: err.stdout || "",
      stderr: err.stderr || "",
      exitCode: err.code || 1,
    };
  }
}

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "vf-e2e-"));
});

afterEach(async () => {
  await fs.remove(tmpDir);
});

describe("CLI E2E", () => {
  it("--help exits with 0 and shows usage", async () => {
    const r = await runCli(["--help"], tmpDir);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("vibe-fucker");
    expect(r.stdout).toContain("inject");
    expect(r.stdout).toContain("clean");
    expect(r.stdout).toContain("status");
  });

  it("--version outputs version", async () => {
    const r = await runCli(["--version"], tmpDir);
    expect(r.exitCode).toBe(0);
    expect(r.stdout.trim()).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("inject --force creates injections", async () => {
    await fs.writeFile(path.join(tmpDir, "a.js"), "const a = 1;\n", "utf-8");

    const r = await runCli(["inject", "--force"], tmpDir);
    expect(r.exitCode).toBe(0);
    // ora writes spinner output to stderr; stdout has stats
    const output = r.stdout + r.stderr;
    expect(output).toContain("Injection complete");

    const content = await fs.readFile(path.join(tmpDir, "a.js"), "utf-8");
    expect(content).toContain("@vibe" + "-fucker:start");
  });

  it("clean restores files", async () => {
    const original = "const a = 1;\n";
    await fs.writeFile(path.join(tmpDir, "a.js"), original, "utf-8");

    await runCli(["inject", "--force"], tmpDir);
    const r = await runCli(["clean"], tmpDir);
    expect(r.exitCode).toBe(0);
    const output = r.stdout + r.stderr;
    expect(output).toContain("Cleaning complete");

    const content = await fs.readFile(path.join(tmpDir, "a.js"), "utf-8");
    expect(content).toBe(original);
  });

  it("status reports clean repo", async () => {
    await fs.writeFile(path.join(tmpDir, "a.js"), "const a = 1;\n", "utf-8");
    const r = await runCli(["status"], tmpDir);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("clean");
  });

  it("status reports injected repo", async () => {
    await fs.writeFile(path.join(tmpDir, "a.js"), "const a = 1;\n", "utf-8");
    await runCli(["inject", "--force"], tmpDir);
    const r = await runCli(["status"], tmpDir);
    expect(r.exitCode).toBe(0);
    // Should mention the infected file count or "Poison detected"
    expect(r.stdout).toMatch(/Infected|poisoned|Poison/i);
  });

  it("inject --dry-run does not modify files", async () => {
    const original = "const a = 1;\n";
    await fs.writeFile(path.join(tmpDir, "a.js"), original, "utf-8");

    const r = await runCli(["inject", "--dry-run", "--force"], tmpDir);
    expect(r.exitCode).toBe(0);
    const output = r.stdout + r.stderr;
    expect(output).toContain("DRY RUN");

    const content = await fs.readFile(path.join(tmpDir, "a.js"), "utf-8");
    expect(content).toBe(original);
  });

  it("verify with no manifest reports nothing", async () => {
    const r = await runCli(["verify"], tmpDir);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("No manifest");
  });

  it("verify after injection reports intact", async () => {
    await fs.writeFile(path.join(tmpDir, "a.js"), "const a = 1;\n", "utf-8");
    await runCli(["inject", "--force"], tmpDir);
    const r = await runCli(["verify"], tmpDir);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("intact");
  });

  it("full cycle: inject → verify → clean → status", async () => {
    await fs.writeFile(path.join(tmpDir, "a.js"), "const a = 1;\n", "utf-8");
    await fs.writeFile(path.join(tmpDir, "b.js"), "const b = 2;\n", "utf-8");

    // Inject
    const inject = await runCli(["inject", "--force"], tmpDir);
    expect(inject.stdout).toContain("Injected");

    // Verify
    const verify = await runCli(["verify"], tmpDir);
    expect(verify.stdout).toContain("intact");

    // Clean
    const clean = await runCli(["clean"], tmpDir);
    expect(clean.stdout).toContain("Restored");

    // Status
    const status = await runCli(["status"], tmpDir);
    expect(status.stdout).toContain("clean");
  });

  it("--json flag outputs valid JSON for inject", async () => {
    await fs.writeFile(path.join(tmpDir, "a.js"), "const a = 1;\n", "utf-8");
    const r = await runCli(["inject", "--force", "--json"], tmpDir);
    expect(r.exitCode).toBe(0);
    const data = JSON.parse(r.stdout);
    expect(data.command).toBe("inject");
    expect(data.injected).toBe(1);
    expect(data.total).toBeGreaterThanOrEqual(1);
  });

  it("--json flag outputs valid JSON for status", async () => {
    await fs.writeFile(path.join(tmpDir, "a.js"), "const a = 1;\n", "utf-8");
    const r = await runCli(["status", "--json"], tmpDir);
    expect(r.exitCode).toBe(0);
    const data = JSON.parse(r.stdout);
    expect(data.command).toBe("status");
    expect(typeof data.total).toBe("number");
  });

  it("--quiet suppresses normal output", async () => {
    await fs.writeFile(path.join(tmpDir, "a.js"), "const a = 1;\n", "utf-8");
    const r = await runCli(["inject", "--force", "--quiet"], tmpDir);
    expect(r.exitCode).toBe(0);
    // Stdout should have no stats/banner output (stderr may have spinner)
    expect(r.stdout.trim()).toBe("");
  });

  it("--target injects only specified files", async () => {
    await fs.writeFile(path.join(tmpDir, "a.js"), "const a = 1;\n", "utf-8");
    await fs.writeFile(path.join(tmpDir, "b.js"), "const b = 2;\n", "utf-8");

    const r = await runCli(["inject", "--force", "--json", "--target", "a.js"], tmpDir);
    expect(r.exitCode).toBe(0);
    const data = JSON.parse(r.stdout);
    expect(data.injected).toBe(1);
    expect(data.total).toBe(1);

    // b.js should NOT be injected
    const bContent = await fs.readFile(path.join(tmpDir, "b.js"), "utf-8");
    expect(bContent).toBe("const b = 2;\n");
  });

  it("multi-language inject via CLI", async () => {
    await fs.writeFile(path.join(tmpDir, "app.py"), "x = 1\n", "utf-8");
    await fs.writeFile(path.join(tmpDir, "main.lua"), "local x = 1\n", "utf-8");

    const r = await runCli(["inject", "--force", "--json"], tmpDir);
    expect(r.exitCode).toBe(0);
    const data = JSON.parse(r.stdout);
    expect(data.injected).toBe(2);

    const pyContent = await fs.readFile(path.join(tmpDir, "app.py"), "utf-8");
    expect(pyContent).toContain("# @vibe");

    const luaContent = await fs.readFile(path.join(tmpDir, "main.lua"), "utf-8");
    expect(luaContent).toContain("-- @vibe");
  });
});
