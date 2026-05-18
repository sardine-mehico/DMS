import { describe, it, expect, beforeAll } from "vitest";
import { encrypt, decrypt } from "../src/lib/crypto";

beforeAll(() => {
  process.env.APP_ENCRYPTION_KEY =
    "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
});

describe("crypto", () => {
  it("round-trips a string", () => {
    const c = encrypt("hello");
    expect(c).not.toBeNull();
    expect(decrypt(c)).toBe("hello");
  });
  it("returns null for null/empty input", () => {
    expect(encrypt(null)).toBeNull();
    expect(encrypt("")).toBeNull();
    expect(decrypt(null)).toBeNull();
    expect(decrypt("")).toBeNull();
  });
  it("rejects tampered payload", () => {
    const c = encrypt("hello")!;
    const tampered = "A" + c.slice(1);
    expect(() => decrypt(tampered)).toThrow();
  });
});
