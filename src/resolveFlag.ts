import { resolveScheduledValue, type ScheduledValue } from "./schedule";

/** One tenant's override of a flag's global default. */
export interface FlagOverride extends ScheduledValue {
  /** The override stops counting after this instant, or `null` for never. */
  expiresAt: Date | null;
}

/** A flag's global definition. */
export interface FlagDefinition extends ScheduledValue {
  /** Whether a tenant override may decide this flag at all. */
  allowOverride: boolean;
  /**
   * "Global off wins": when true, the global default is a kill switch. An
   * override or a plan can only turn the flag on while the default is on.
   */
  globalOffWins?: boolean;
}

export interface ResolveFlagInput {
  definition: FlagDefinition;
  /** This tenant's override, if any. */
  override?: FlagOverride | null;
  /** One clock for a whole batch, so flags cannot disagree mid-resolution. */
  now: Date;
  /**
   * True when the tenant's paid plan includes this flag. Leave it out if you
   * have no plans.
   */
  planGrants?: boolean;
  /**
   * When true, a plan-controlled flag needs its global default on AND a plan
   * grant (a launch gate). When false, either one is enough.
   */
  requireLaunchForPlan?: boolean;
}

/** True when the override exists, is allowed, and has not expired. */
export const isOverrideDecisive = (
  definition: Pick<FlagDefinition, "allowOverride">,
  override: Pick<FlagOverride, "expiresAt"> | null | undefined,
  now: Date
): boolean =>
  definition.allowOverride &&
  !!override &&
  (!override.expiresAt || now <= override.expiresAt);

/**
 * Whether a flag is on for one tenant. Precedence:
 *
 * 1. Global-off-wins flags: on only when the global default is on, and then
 *    the override decides, else the plan.
 * 2. Otherwise a decisive (allowed, unexpired) override decides.
 * 3. Otherwise the plan grant or the global default turns it on; with
 *    `requireLaunchForPlan`, both are needed.
 *
 * Every value goes through its scheduled change first.
 */
export const resolveFlag = ({
  definition,
  override,
  now,
  planGrants = false,
  requireLaunchForPlan = false,
}: ResolveFlagInput): boolean => {
  const globalOn = resolveScheduledValue(definition, now);
  const overrideValue =
    override && isOverrideDecisive(definition, override, now)
      ? resolveScheduledValue(override, now)
      : null;

  if (definition.globalOffWins) {
    return globalOn && (overrideValue ?? planGrants);
  }
  if (overrideValue !== null) return overrideValue;
  return requireLaunchForPlan ? planGrants && globalOn : planGrants || globalOn;
};
