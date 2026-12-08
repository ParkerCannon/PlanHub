import { describe, expect, it } from "vitest";
import {
  compareVersions,
  isNewerVersion,
  normalizeVersion,
  parseVersion,
} from "@/core/version";

describe("version helpers", () => {
  it("parses tagged versions", () => {
    expect(parseVersion("v1.2.3")).toEqual([1, 2, 3]);
    expect(parseVersion("0.1")).toEqual([0, 1, 0]);
    expect(parseVersion("2")).toEqual([2, 0, 0]);
    expect(parseVersion("release")).toBeNull();
  });

  it("compares numeric segments", () => {
    expect(compareVersions("0.2.0", "0.1.9")).toBeGreaterThan(0);
    expect(compareVersions("1.0.0", "1.0.0")).toBe(0);
    expect(compareVersions("0.9.9", "1.0.0")).toBeLessThan(0);
    expect(compareVersions("1.0.10", "1.0.9")).toBeGreaterThan(0);
  });

  it("normalizes tags", () => {
    expect(normalizeVersion("v2.4.1")).toBe("2.4.1");
    expect(normalizeVersion("2.4")).toBe("2.4.0");
    expect(normalizeVersion("v0.1.0-beta.2")).toBe("0.1.0");
  });

  it("detects newer versions", () => {
    expect(isNewerVersion("0.2.0", "0.1.0")).toBe(true);
    expect(isNewerVersion("0.1.0", "0.1.0")).toBe(false);
    expect(isNewerVersion("0.1.0", "0.2.0")).toBe(false);
  });
});
