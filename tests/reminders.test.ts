import { describe, it, expect } from "vitest";
import { decideReminder } from "../src/worker/jobs/decideReminder";

describe("decideReminder", () => {
  it("returns null if no thresholds", () => {
    expect(decideReminder([], 5, false, false)).toBeNull();
  });
  it("sends first reminder when below largest threshold and not yet sent", () => {
    expect(decideReminder([60, 14], 30, false, false)).toEqual({
      which: 1,
      threshold: 60,
    });
  });
  it("does not send first reminder if already sent", () => {
    const r = decideReminder([60, 14], 30, true, false);
    expect(r).toBeNull();
  });
  it("sends second reminder when below smaller threshold and first already sent", () => {
    expect(decideReminder([60, 14], 7, true, false)).toEqual({
      which: 2,
      threshold: 14,
    });
  });
  it("returns null when above all thresholds", () => {
    expect(decideReminder([60, 14], 90, false, false)).toBeNull();
  });
  it("works with a single threshold", () => {
    expect(decideReminder([30], 10, false, false)).toEqual({
      which: 1,
      threshold: 30,
    });
  });
});
