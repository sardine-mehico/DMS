import { describe, it, expect } from "vitest";
import {
  parseOverrides,
  applyOverrides,
} from "../src/lib/domain/telegramOverrides";
import type { Taxonomy } from "../src/lib/settings";

const tax: Taxonomy = {
  doc_types: ["Receipt", "Tax Invoice", "Invoice"],
  owners: ["Sam", "Sarah", "Office PC Cleaning"],
  categories: {
    Vehicle: ["Honda CRV", "Toyota Yaris"],
    Business: ["Receipt", "Payroll"],
  },
  category_names: ["Vehicle", "Business"],
};

describe("parseOverrides", () => {
  it("returns empty for missing caption", () => {
    expect(parseOverrides("", tax).overrides).toEqual({});
    expect(parseOverrides(null, tax).overrides).toEqual({});
  });

  it("parses owner alias", () => {
    const { overrides } = parseOverrides("user: Sam", tax);
    expect(overrides.owner).toEqual(["Sam"]);
  });

  it("matches owners case-insensitively", () => {
    const { overrides } = parseOverrides("owner: sam", tax);
    expect(overrides.owner).toEqual(["Sam"]);
  });

  it("ignores unknown owner with reason", () => {
    const { overrides, ignored } = parseOverrides("user: Bob", tax);
    expect(overrides.owner).toBeUndefined();
    expect(ignored[0]).toEqual({ key: "owner", value: "Bob", reason: "unknown owner" });
  });

  it("parses category + subcategory", () => {
    const { overrides } = parseOverrides(
      "category: Vehicle, subcategory: Honda CRV",
      tax,
    );
    expect(overrides.category).toBe("Vehicle");
    expect(overrides.subcategory).toBe("Honda CRV");
  });

  it("parses tags split on / or ;", () => {
    const { overrides } = parseOverrides("tags: honda/crv;service", tax);
    expect(overrides.tags).toEqual(["honda", "crv", "service"]);
  });

  it("ignores unknown key", () => {
    const { overrides, ignored } = parseOverrides("colour: blue", tax);
    expect(overrides).toEqual({});
    expect(ignored[0].reason).toBe("unknown key");
  });

  it("validates subcategory against active category", () => {
    const { overrides, ignored } = parseOverrides(
      "category: Vehicle, subcategory: Payroll",
      tax,
    );
    expect(overrides.category).toBe("Vehicle");
    expect(overrides.subcategory).toBeUndefined();
    expect(ignored.find((i) => i.key === "subcategory")?.reason).toBe(
      "unknown subcategory",
    );
  });
});

describe("applyOverrides", () => {
  it("overwrites single-value fields", () => {
    const out = applyOverrides(
      { category: "Business", owner: ["Sam"] },
      { category: "Vehicle" },
    );
    expect(out.category).toBe("Vehicle");
    expect(out.owner).toEqual(["Sam"]);
  });

  it("unions tags rather than replacing", () => {
    const out = applyOverrides(
      { tags: ["receipt"] },
      { tags: ["honda", "crv"] },
    );
    expect(out.tags).toEqual(["receipt", "honda", "crv"]);
  });

  it("ignores undefined fields", () => {
    const out = applyOverrides({ category: "Vehicle" }, {});
    expect(out.category).toBe("Vehicle");
  });
});
