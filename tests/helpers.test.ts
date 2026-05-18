import { describe, it, expect } from "vitest";
import { daysUntil, statusOf, confColor, slugify, makeFilename } from "../src/lib/domain/helpers";

describe("daysUntil", () => {
  it("returns null for nullish", () => {
    expect(daysUntil(null)).toBeNull();
    expect(daysUntil(undefined)).toBeNull();
  });
  it("returns 0 for today", () => {
    const today = new Date().toISOString().slice(0, 10);
    expect(daysUntil(today)).toBe(0);
  });
  it("returns negative for past", () => {
    expect(daysUntil("2000-01-01")).toBeLessThan(0);
  });
});

describe("statusOf", () => {
  it("returns none with no expiry", () => {
    expect(statusOf({ expiry_date: null })).toBe("none");
  });
  it("returns expired for past dates", () => {
    expect(statusOf({ expiry_date: "2000-01-01" })).toBe("expired");
  });
});

describe("confColor", () => {
  it("≥ 0.90 → success", () => {
    expect(confColor(0.95)).toContain("success");
  });
  it("≥ 0.80 → warning", () => {
    expect(confColor(0.85)).toContain("warning");
  });
  it("< 0.80 → danger", () => {
    expect(confColor(0.5)).toContain("danger");
  });
});

describe("slugify + makeFilename", () => {
  it("slugifies", () => {
    expect(slugify("Hello, World! 2024")).toBe("hello-world-2024");
  });
  it("builds filename", () => {
    expect(makeFilename("2026-05-18", "bunnings-hardware", "pdf")).toBe(
      "2026-05-18-bunnings-hardware.pdf",
    );
  });
});
