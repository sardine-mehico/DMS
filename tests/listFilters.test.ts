import { describe, it, expect } from "vitest";
import {
  parseListFilters,
  buildListSearch,
  collapsePages,
} from "../src/lib/domain/listFilters";

describe("parseListFilters", () => {
  it("returns defaults for empty params", () => {
    const f = parseListFilters({});
    expect(f).toEqual({
      q: "",
      type: [],
      owner: [],
      cat: [],
      status: "",
      inbox: false,
      sort: "document_date",
      dir: "desc",
      page: 1,
    });
  });

  it("parses CSV multi-value filters", () => {
    const f = parseListFilters({ type: "Receipt,Invoice", owner: "Sam,Sarah" });
    expect(f.type).toEqual(["Receipt", "Invoice"]);
    expect(f.owner).toEqual(["Sam", "Sarah"]);
  });

  it("clamps invalid page to 1", () => {
    expect(parseListFilters({ page: "abc" }).page).toBe(1);
    expect(parseListFilters({ page: "0" }).page).toBe(1);
    expect(parseListFilters({ page: "-5" }).page).toBe(1);
    expect(parseListFilters({ page: "7" }).page).toBe(7);
  });

  it("rejects unknown sort + status, falls back to defaults", () => {
    const f = parseListFilters({ sort: "bogus", status: "wat" });
    expect(f.sort).toBe("document_date");
    expect(f.status).toBe("");
  });

  it("accepts valid sort + dir", () => {
    const f = parseListFilters({ sort: "doc_name", dir: "asc" });
    expect(f.sort).toBe("doc_name");
    expect(f.dir).toBe("asc");
  });
});

describe("buildListSearch", () => {
  it("returns empty string when no params worth emitting", () => {
    expect(buildListSearch({ q: "", page: 1 })).toBe("");
  });

  it("emits only non-default values", () => {
    const out = buildListSearch({
      q: "honda",
      type: ["Receipt"],
      page: 3,
      sort: "doc_name",
      dir: "asc",
    });
    expect(out).toBe("?q=honda&type=Receipt&sort=doc_name&dir=asc&page=3");
  });

  it("merges override on top of base", () => {
    const out = buildListSearch({ q: "honda", page: 3 }, { page: 5 });
    expect(out).toBe("?q=honda&page=5");
  });

  it("resets page when resetPage flag is set", () => {
    const out = buildListSearch(
      { q: "honda", page: 5, type: ["Receipt"] },
      { type: ["Invoice"] },
      { resetPage: true },
    );
    expect(out).toBe("?q=honda&type=Invoice");
  });

  it("preserves inbox=1 across filter changes", () => {
    const out = buildListSearch(
      { inbox: true, page: 2 },
      { q: "foo" },
      { resetPage: true },
    );
    expect(out).toContain("inbox=1");
    expect(out).toContain("q=foo");
    expect(out).not.toContain("page=");
  });
});

describe("collapsePages", () => {
  it("returns [1] for total = 1", () => {
    expect(collapsePages(1, 1)).toEqual([1]);
  });

  it("returns all pages when no gap", () => {
    expect(collapsePages(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("collapses far-right side", () => {
    expect(collapsePages(1, 10)).toEqual([1, 2, "ellipsis", 10]);
    expect(collapsePages(2, 10)).toEqual([1, 2, 3, "ellipsis", 10]);
  });

  it("collapses far-left side", () => {
    expect(collapsePages(10, 10)).toEqual([1, "ellipsis", 9, 10]);
    expect(collapsePages(9, 10)).toEqual([1, "ellipsis", 8, 9, 10]);
  });

  it("collapses both sides in the middle", () => {
    expect(collapsePages(5, 10)).toEqual([1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
  });

  it("clamps current out of range", () => {
    expect(collapsePages(99, 10)).toEqual([1, "ellipsis", 9, 10]);
    expect(collapsePages(0, 10)).toEqual([1, 2, "ellipsis", 10]);
  });
});
