// Template tests

import { describe, it, expect } from "vitest";
import { selectTemplate, getTemplateCount, listTemplates } from "../src/templates.js";

describe("selectTemplate", () => {
  it("returns an array of strings", () => {
    const template = selectTemplate(0);
    expect(Array.isArray(template)).toBe(true);
    for (const line of template) {
      expect(typeof line).toBe("string");
    }
  });

  it("is deterministic", () => {
    const a = selectTemplate(42);
    const b = selectTemplate(42);
    expect(a).toEqual(b);
  });

  it("handles negative seeds", () => {
    const template = selectTemplate(-5);
    expect(Array.isArray(template)).toBe(true);
    expect(template.length).toBeGreaterThan(0);
  });

  it("wraps around for large seeds", () => {
    const count = getTemplateCount();
    const a = selectTemplate(3);
    const b = selectTemplate(3 + count);
    expect(a).toEqual(b);
  });

  it("no template line exceeds 80 chars", () => {
    const templates = listTemplates();
    for (const t of templates) {
      for (const line of t.lines) {
        expect(line.length).toBeLessThanOrEqual(80);
      }
    }
  });

  it("no template contains CI-trigger keywords", () => {
    const forbidden = ["TODO", "FIXME", "HACK", "XXX", "BUG"];
    const templates = listTemplates();
    for (const t of templates) {
      for (const line of t.lines) {
        for (const kw of forbidden) {
          expect(line.toUpperCase()).not.toContain(kw);
        }
      }
    }
  });
});

describe("getTemplateCount", () => {
  it("returns at least 20 templates", () => {
    expect(getTemplateCount()).toBeGreaterThanOrEqual(20);
  });
});

describe("listTemplates", () => {
  it("returns all templates with index and lines", () => {
    const templates = listTemplates();
    expect(templates.length).toBe(getTemplateCount());
    for (let i = 0; i < templates.length; i++) {
      expect(templates[i].index).toBe(i);
      expect(Array.isArray(templates[i].lines)).toBe(true);
      expect(templates[i].lines.length).toBeGreaterThan(0);
    }
  });
});
