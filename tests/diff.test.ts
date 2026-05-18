import { describe, it, expect } from "vitest";
import { diffExtraction } from "../src/lib/domain/diff";

describe("diffExtraction", () => {
  it("returns empty fields_changed when identical", () => {
    const ai = { doc_name: "X", category: "Vehicle", tags: ["a", "b"] };
    const user = { doc_name: "X", category: "Vehicle", tags: ["a", "b"] };
    expect(diffExtraction(ai, user).fields_changed).toEqual([]);
  });

  it("detects a single field change", () => {
    const ai = { doc_name: "X", category: "Vehicle" };
    const user = { doc_name: "X", category: "Insurance" };
    expect(diffExtraction(ai, user).fields_changed).toEqual(["category"]);
  });

  it("treats array order as insignificant when content matches", () => {
    const ai = { tags: ["b", "a"] };
    const user = { tags: ["a", "b"] };
    expect(diffExtraction(ai, user).fields_changed).toEqual([]);
  });

  it("treats null, undefined, and empty string as equal", () => {
    const ai = { subcategory: null, doc_number: "" };
    const user = { subcategory: "", doc_number: undefined };
    expect(diffExtraction(ai, user).fields_changed).toEqual([]);
  });

  it("flags case differences in arrays via lowercased compare", () => {
    const ai = { tags: ["Honda"] };
    const user = { tags: ["honda"] };
    expect(diffExtraction(ai, user).fields_changed).toEqual([]);
  });

  it("flags a real correction", () => {
    const ai = { owner: ["Sam"], tags: ["car"] };
    const user = { owner: ["Sarah"], tags: ["car"] };
    expect(diffExtraction(ai, user).fields_changed).toEqual(["owner"]);
  });
});
