import { describe, expect, test } from "bun:test";
import { decodeFlagMask, encodeFlagMask } from "../src/mask";

const order = ["A", "B", "C", "D", "E", "F", "G", "H", "I"] as const;
type F = (typeof order)[number];

describe("flag mask", () => {
  test("round-trips across a byte boundary", () => {
    const entries = order.map((flag, i) => ({ flag, enabled: i % 2 === 0 }));
    const mask = encodeFlagMask<F>(entries, order);
    expect(mask).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeFlagMask<F>(mask as string, order)).toEqual(entries);
  });

  test("skips retired flags and rejects junk", () => {
    const mask = encodeFlagMask<F>([{ flag: "B", enabled: true }], order) as string;
    const decoded = decodeFlagMask<F>(mask, order, ["A"]);
    expect(decoded?.find((e) => e.flag === "A")).toBeUndefined();
    expect(decoded?.find((e) => e.flag === "B")?.enabled).toBe(true);
    expect(decodeFlagMask<F>("@@@", order)).toBeNull();
    expect(encodeFlagMask<F>([], order)).toBeNull();
  });
});
