// Template tests

import { describe, it, expect } from "vitest";
import { selectTemplate, getTemplateCount, listTemplates, getThemeNames, getThemeTemplates, THEME_PRESETS } from "../src/templates.js";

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

  it("includes custom templates when provided", () => {
    const custom = [["CUSTOM:", "This is a custom template."]];
    const templates = listTemplates(custom);
    const lastTemplate = templates[templates.length - 1];
    expect(lastTemplate.custom).toBe(true);
    expect(lastTemplate.lines).toEqual(custom[0]);
  });
});

describe("custom templates", () => {
  it("selectTemplate uses custom templates when provided", () => {
    const custom = [["MY CUSTOM:", "Custom template content."]];
    const builtInCount = getTemplateCount();
    // Use a seed that should select the custom template
    const result = selectTemplate(builtInCount, custom);
    expect(result).toEqual(custom[0]);
  });

  it("getTemplateCount includes custom templates", () => {
    const custom = [["A"], ["B"], ["C"]];
    const baseCount = getTemplateCount();
    expect(getTemplateCount(custom)).toBe(baseCount + 3);
  });
});

describe("theme presets", () => {
  it("getThemeNames returns all preset names", () => {
    const names = getThemeNames();
    expect(names).toContain("corporate");
    expect(names).toContain("paranoid");
    expect(names).toContain("legacy");
    expect(names).toContain("chaos");
  });

  it("getThemeTemplates returns templates for valid theme", () => {
    const templates = getThemeTemplates("corporate");
    expect(Array.isArray(templates)).toBe(true);
    expect(templates.length).toBeGreaterThan(0);
    for (const t of templates) {
      expect(Array.isArray(t)).toBe(true);
      expect(t.length).toBeGreaterThan(0);
    }
  });

  it("getThemeTemplates returns null for unknown theme", () => {
    expect(getThemeTemplates("nonexistent")).toBeNull();
  });

  it("no theme template contains CI-trigger keywords", () => {
    const forbidden = [/\bTODO\b/, /\bFIXME\b/, /\bHACK\b/, /\bXXX\b/, /\bBUG\b/];
    for (const name of getThemeNames()) {
      const templates = getThemeTemplates(name);
      for (const t of templates) {
        for (const line of t) {
          for (const kw of forbidden) {
            expect(line.toUpperCase()).not.toMatch(kw);
          }
        }
      }
    }
  });

  it("each theme has at least 4 templates", () => {
    for (const name of getThemeNames()) {
      const templates = getThemeTemplates(name);
      expect(templates.length).toBeGreaterThanOrEqual(4);
    }
  });
});
