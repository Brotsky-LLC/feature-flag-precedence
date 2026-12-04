import { describe, expect, test } from "bun:test";
import { type FlagDefinition, isOverrideDecisive, resolveFlag } from "../src/resolveFlag";
import { resolveScheduledValue } from "../src/schedule";

const now = new Date("2026-06-01T12:00:00Z");
const earlier = new Date("2026-05-01T00:00:00Z");
const later = new Date("2026-07-01T00:00:00Z");

const def = (over: Partial<FlagDefinition> = {}): FlagDefinition => ({
  value: false,
  scheduledChangeAt: null,
  scheduledChangeValue: null,
  allowOverride: true,
  ...over,
});
const override = (enabled: boolean, expiresAt: Date | null = null) => ({
  value: enabled,
  expiresAt,
  scheduledChangeAt: null,
  scheduledChangeValue: null,
});

describe("resolveScheduledValue", () => {
  test("keeps the current value before the change and takes the new one after", () => {
    const v = { value: false, scheduledChangeAt: later, scheduledChangeValue: true };
    expect(resolveScheduledValue(v, now)).toBe(false);
    expect(resolveScheduledValue(v, new Date("2026-08-01T00:00:00Z"))).toBe(true);
  });
  test("ignores a half-set schedule", () => {
    expect(
      resolveScheduledValue({ value: true, scheduledChangeAt: earlier, scheduledChangeValue: null }, now)
    ).toBe(true);
  });
});

describe("resolveFlag", () => {
  test("uses the global default with no override or plan", () => {
    expect(resolveFlag({ definition: def({ value: true }), now })).toBe(true);
    expect(resolveFlag({ definition: def(), now })).toBe(false);
  });

  test("a decisive override wins over the default", () => {
    expect(resolveFlag({ definition: def({ value: true }), override: override(false), now })).toBe(false);
    expect(resolveFlag({ definition: def(), override: override(true), now })).toBe(true);
  });

  test("an expired or disallowed override does not count", () => {
    expect(resolveFlag({ definition: def(), override: override(true, earlier), now })).toBe(false);
    expect(
      resolveFlag({ definition: def({ allowOverride: false }), override: override(true), now })
    ).toBe(false);
    expect(isOverrideDecisive(def(), override(true, later), now)).toBe(true);
  });

  test("a plan grant turns it on, or needs the launch too when asked", () => {
    expect(resolveFlag({ definition: def(), now, planGrants: true })).toBe(true);
    expect(
      resolveFlag({ definition: def(), now, planGrants: true, requireLaunchForPlan: true })
    ).toBe(false);
    expect(
      resolveFlag({ definition: def({ value: true }), now, planGrants: true, requireLaunchForPlan: true })
    ).toBe(true);
  });

  test("global off wins: nothing turns on a killed flag", () => {
    const killed = def({ globalOffWins: true });
    expect(resolveFlag({ definition: killed, override: override(true), now, planGrants: true })).toBe(false);
    const live = def({ value: true, globalOffWins: true });
    expect(resolveFlag({ definition: live, now })).toBe(false);
    expect(resolveFlag({ definition: live, now, planGrants: true })).toBe(true);
    expect(resolveFlag({ definition: live, override: override(false), now, planGrants: true })).toBe(false);
  });

  test("scheduled changes apply to the default and the override", () => {
    const scheduled = def({ scheduledChangeAt: earlier, scheduledChangeValue: true });
    expect(resolveFlag({ definition: scheduled, now })).toBe(true);
    const flipping = { ...override(true), scheduledChangeAt: earlier, scheduledChangeValue: false };
    expect(resolveFlag({ definition: def({ value: true }), override: flipping, now })).toBe(false);
  });
});
