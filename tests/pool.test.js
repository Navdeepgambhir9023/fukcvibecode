// Pool (concurrency limiter) tests

import { describe, it, expect } from "vitest";
import { pool } from "../src/pool.js";

describe("pool", () => {
  it("processes all items", async () => {
    const items = [1, 2, 3, 4, 5];
    const results = await pool(items, async (x) => x * 2, 3);
    expect(results).toEqual([2, 4, 6, 8, 10]);
  });

  it("returns results in order", async () => {
    const items = [3, 1, 2];
    const results = await pool(
      items,
      async (x) => {
        // Add variable delay to test ordering
        await new Promise((r) => setTimeout(r, x * 10));
        return x;
      },
      2
    );
    expect(results).toEqual([3, 1, 2]);
  });

  it("respects concurrency limit", async () => {
    let active = 0;
    let maxActive = 0;
    const items = Array.from({ length: 20 }, (_, i) => i);

    await pool(
      items,
      async (x) => {
        active++;
        maxActive = Math.max(maxActive, active);
        await new Promise((r) => setTimeout(r, 10));
        active--;
        return x;
      },
      5
    );

    expect(maxActive).toBeLessThanOrEqual(5);
    expect(maxActive).toBeGreaterThan(1);
  });

  it("handles empty array", async () => {
    const results = await pool([], async (x) => x, 5);
    expect(results).toEqual([]);
  });

  it("handles single item", async () => {
    const results = await pool([42], async (x) => x * 2, 5);
    expect(results).toEqual([84]);
  });

  it("handles errors in individual items", async () => {
    const items = [1, 2, 3];
    await expect(
      pool(
        items,
        async (x) => {
          if (x === 2) throw new Error("fail");
          return x;
        },
        2
      )
    ).rejects.toThrow("fail");
  });
});
