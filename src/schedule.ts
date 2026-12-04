/** A boolean that may flip to another value at a set time. */
export interface ScheduledValue {
  value: boolean;
  /** When the scheduled change takes effect, or `null` for none. */
  scheduledChangeAt: Date | null;
  /** The value from `scheduledChangeAt` on, or `null` for none. */
  scheduledChangeValue: boolean | null;
}

/**
 * The value in force at `now`: the scheduled value once its time has passed,
 * else the current one. Evaluated at read time, so no job has to run at the
 * scheduled instant.
 */
export const resolveScheduledValue = (
  { value, scheduledChangeAt, scheduledChangeValue }: ScheduledValue,
  now: Date = new Date()
): boolean =>
  scheduledChangeAt !== null &&
  scheduledChangeValue !== null &&
  now >= scheduledChangeAt
    ? scheduledChangeValue
    : value;
