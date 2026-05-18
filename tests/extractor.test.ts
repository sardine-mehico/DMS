import { describe, it, expect } from "vitest";
import { classifyError } from "../src/lib/extractor";

describe("classifyError", () => {
  it("classifies 429 as rate_limit", () => {
    expect(classifyError({ status: 429 })).toBe("rate_limit");
  });
  it("classifies 5xx as server_error", () => {
    expect(classifyError({ status: 503 })).toBe("server_error");
    expect(classifyError({ response: { status: 502 } })).toBe("server_error");
  });
  it("classifies ETIMEDOUT as timeout", () => {
    expect(classifyError({ code: "ETIMEDOUT" })).toBe("timeout");
    expect(classifyError({ message: "request timeout exceeded" })).toBe(
      "timeout",
    );
  });
  it("classifies SAFETY as safety_block", () => {
    expect(classifyError({ message: "SAFETY rating blocked output" })).toBe(
      "safety_block",
    );
    expect(classifyError({ message: "Content blocked by policy" })).toBe(
      "safety_block",
    );
  });
  it("returns null for unknowns", () => {
    expect(classifyError({})).toBeNull();
    expect(classifyError(null)).toBeNull();
    expect(classifyError({ status: 400 })).toBeNull();
  });
});
