// Scatter module tests — unit tests for scatter injection

import { describe, it, expect } from "vitest";
import {
  findScatterPoints,
  insertScatterBlocks,
} from "../src/scatter.js";
import { containsMarker, removeBlocks } from "../src/block.js";

describe("findScatterPoints", () => {
  it("finds function definitions in JS", () => {
    const content = [
      "// header",
      "",
      "function add(a, b) {",
      "  return a + b;",
      "}",
      "",
      "function sub(a, b) {",
      "  return a - b;",
      "}",
    ].join("\n");

    const points = findScatterPoints(content, "abcdef123456");
    expect(points.length).toBeGreaterThanOrEqual(2);
    expect(points).toContain(2); // line 2: "function add"
    expect(points).toContain(6); // line 6: "function sub"
  });

  it("finds class and export definitions", () => {
    const content = [
      "import { foo } from './bar';",
      "",
      "export class MyClass {",
      "  constructor() {}",
      "}",
      "",
      "export const handler = async (req) => {",
      "  return req;",
      "};",
    ].join("\n");

    const points = findScatterPoints(content, "abcdef123456");
    expect(points).toContain(2); // export class
    expect(points).toContain(6); // export const handler
  });

  it("finds Python definitions", () => {
    const content = [
      "import os",
      "",
      "def hello():",
      "    print('hello')",
      "",
      "class World:",
      "    pass",
      "",
      "async def async_fn():",
      "    pass",
    ].join("\n");

    const points = findScatterPoints(content, "abcdef123456");
    expect(points).toContain(2); // def hello
    expect(points).toContain(5); // class World
    expect(points).toContain(8); // async def
  });

  it("finds Go definitions", () => {
    const content = [
      "package main",
      "",
      "func main() {",
      '    fmt.Println("hello")',
      "}",
      "",
      "type Config struct {",
      "    Name string",
      "}",
    ].join("\n");

    const points = findScatterPoints(content, "abcdef123456");
    expect(points).toContain(2); // func main
    expect(points).toContain(6); // type Config struct
  });

  it("finds Rust definitions", () => {
    const content = [
      "use std::io;",
      "",
      "pub fn hello() {",
      '    println!("hello");',
      "}",
      "",
      "struct Point {",
      "    x: f64,",
      "}",
      "",
      "impl Point {",
      "    fn new() -> Self { Point { x: 0.0 } }",
      "}",
    ].join("\n");

    const points = findScatterPoints(content, "abcdef123456");
    expect(points).toContain(2); // pub fn
    expect(points).toContain(6); // struct
    expect(points).toContain(10); // impl
  });

  it("finds shell function definitions", () => {
    const content = [
      "#!/bin/bash",
      "",
      "setup() {",
      "    echo 'setup'",
      "}",
      "",
      "cleanup() {",
      "    echo 'cleanup'",
      "}",
    ].join("\n");

    const points = findScatterPoints(content, "abcdef123456");
    expect(points).toContain(2);
    expect(points).toContain(6);
  });

  it("does not inject at line 0", () => {
    const content = "function topLevel() {\n  return 1;\n}\n";
    const points = findScatterPoints(content, "abcdef123456");
    expect(points).not.toContain(0);
  });

  it("limits to maxPoints", () => {
    const lines = [];
    for (let i = 0; i < 20; i++) {
      lines.push(`function fn${i}() {}`);
      lines.push("");
    }
    const content = lines.join("\n");
    const points = findScatterPoints(content, "abcdef123456", 3);
    expect(points.length).toBeLessThanOrEqual(3);
  });

  it("returns empty for files without definitions", () => {
    const content = "const x = 1;\nconst y = 2;\nconst z = 3;\n";
    const points = findScatterPoints(content, "abcdef123456");
    expect(points).toEqual([]);
  });
});

describe("insertScatterBlocks", () => {
  it("inserts blocks with // prefix", () => {
    const content = [
      "const a = 1;",
      "",
      "function hello() {",
      "  return 'hello';",
      "}",
      "",
      "function world() {",
      "  return 'world';",
      "}",
    ].join("\n");

    const result = insertScatterBlocks(content, "abcdef123456", "//");
    expect(result.ids.length).toBeGreaterThan(0);
    expect(containsMarker(result.content)).toBe(true);
    // Check markers are present
    for (const id of result.ids) {
      expect(result.content).toContain(id);
    }
  });

  it("inserts blocks with # prefix for Python", () => {
    const content = [
      "import os",
      "",
      "def hello():",
      "    pass",
      "",
      "def world():",
      "    pass",
    ].join("\n");

    const result = insertScatterBlocks(content, "abcdef123456", "#");
    expect(result.ids.length).toBeGreaterThan(0);
    for (const id of result.ids) {
      expect(result.content).toContain(`# `);
      expect(result.content).toContain(id);
    }
  });

  it("produces content that can be fully cleaned", () => {
    const content = [
      "const a = 1;",
      "",
      "function hello() {",
      "  return 'hello';",
      "}",
      "",
      "function world() {",
      "  return 'world';",
      "}",
    ].join("\n");

    const result = insertScatterBlocks(content, "abcdef123456", "//");
    expect(result.ids.length).toBeGreaterThan(0);
    // Clean should remove all injected blocks
    const cleaned = removeBlocks(result.content, "//");
    expect(cleaned).toBe(content);
  });

  it("produces content that can be cleaned with # prefix", () => {
    const content = [
      "import os",
      "",
      "def hello():",
      "    pass",
      "",
      "def world():",
      "    pass",
    ].join("\n");

    const result = insertScatterBlocks(content, "abcdef123456", "#");
    const cleaned = removeBlocks(result.content, "#");
    expect(cleaned).toBe(content);
  });

  it("returns empty IDs for files with no scatter points", () => {
    const content = "const x = 1;\nconst y = 2;\n";
    const result = insertScatterBlocks(content, "abcdef123456", "//");
    expect(result.ids).toEqual([]);
    expect(result.content).toBe(content);
  });

  it("scatter IDs are deterministic", () => {
    const content = [
      "const a = 1;",
      "",
      "function fn1() {}",
      "",
      "function fn2() {}",
    ].join("\n");

    const r1 = insertScatterBlocks(content, "abcdef123456", "//");
    const r2 = insertScatterBlocks(content, "abcdef123456", "//");
    expect(r1.ids).toEqual(r2.ids);
    expect(r1.content).toBe(r2.content);
  });

  it("different baseId produces different scatter IDs", () => {
    const content = [
      "const a = 1;",
      "",
      "function fn1() {}",
      "",
      "function fn2() {}",
    ].join("\n");

    const r1 = insertScatterBlocks(content, "abcdef123456", "//");
    const r2 = insertScatterBlocks(content, "999fff000aaa", "//");
    expect(r1.ids).not.toEqual(r2.ids);
  });
});
