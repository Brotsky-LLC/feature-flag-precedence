import { describe, expect, test } from "bun:test";
import { applyParentGates, expandWithAncestors, listAncestors } from "../src/parents";

type Flag = "REPORTS" | "REPORTS_SCHEDULES" | "REPORTS_SCHEDULES_EMAIL" | "OTHER";
const parentOf = {
  REPORTS_SCHEDULES: "REPORTS",
  REPORTS_SCHEDULES_EMAIL: "REPORTS_SCHEDULES",
} as const satisfies Partial<Record<Flag, Flag>>;

describe("parent gates", () => {
  test("lists ancestors nearest first", () => {
    expect(listAncestors<Flag>("REPORTS_SCHEDULES_EMAIL", parentOf)).toEqual([
      "REPORTS_SCHEDULES",
      "REPORTS",
    ]);
  });

  test("stops on a cycle", () => {
    expect(listAncestors<"A" | "B">("A", { A: "B", B: "A" })).toEqual(["B"]);
  });

  test("expands a request to include ancestors", () => {
    expect(expandWithAncestors<Flag>(["REPORTS_SCHEDULES_EMAIL", "OTHER"], parentOf).sort()).toEqual(
      ["OTHER", "REPORTS", "REPORTS_SCHEDULES", "REPORTS_SCHEDULES_EMAIL"]
    );
  });

  test("a child is off when any ancestor is off", () => {
    const gated = applyParentGates<Flag, Partial<Record<Flag, boolean>>>(
      { REPORTS: false, REPORTS_SCHEDULES: true, REPORTS_SCHEDULES_EMAIL: true, OTHER: true },
      parentOf
    );
    expect(gated).toEqual({
      REPORTS: false,
      REPORTS_SCHEDULES: false,
      REPORTS_SCHEDULES_EMAIL: false,
      OTHER: true,
    });
  });

  test("returns the same object when nothing changes, and ignores unevaluated parents", () => {
    const access = { REPORTS_SCHEDULES: true } as Partial<Record<Flag, boolean>>;
    expect(applyParentGates<Flag, typeof access>(access, parentOf)).toBe(access);
  });
});
