/** Child flag → parent flag. A tab or add-on names the module it lives in. */
export type FlagParentMap<F extends string = string> = Readonly<
  Partial<Record<F, F>>
>;

/** Flag → resolved on/off. */
export type FlagAccessMap<F extends string = string> = Partial<Record<F, boolean>>;

/** Parent, grandparent, ... of `flag`, nearest first. Stops on a cycle. */
export const listAncestors = <F extends string>(
  flag: F,
  parentOf: FlagParentMap<F>
): F[] => {
  const ancestors: F[] = [];
  let current = parentOf[flag];
  while (current !== undefined && !ancestors.includes(current)) {
    if (current === flag) break;
    ancestors.push(current);
    current = parentOf[current];
  }
  return ancestors;
};

/**
 * Every flag the caller asked about plus all their ancestors, so a gate can
 * see each parent's value. Evaluate this set, then call
 * {@link applyParentGates}.
 */
export const expandWithAncestors = <F extends string>(
  flags: readonly F[],
  parentOf: FlagParentMap<F>
): F[] => {
  const all = new Set<F>(flags);
  for (const flag of flags) {
    for (const ancestor of listAncestors(flag, parentOf)) all.add(ancestor);
  }
  return [...all];
};

/**
 * Turns every child off whose parent (or any ancestor) reads `false`. Only an
 * explicit `false` counts: a parent the caller did not evaluate leaves the
 * child alone. Returns the same object when nothing changes.
 */
export const applyParentGates = <F extends string, T extends FlagAccessMap<F>>(
  access: T,
  parentOf: FlagParentMap<F>
): T => {
  let gated: T | null = null;
  for (const flag of Object.keys(access) as F[]) {
    if (access[flag] !== true) continue;
    const parentOff = listAncestors(flag, parentOf).some(
      (ancestor) => access[ancestor] === false
    );
    if (parentOff) {
      gated ??= { ...access };
      (gated as FlagAccessMap<F>)[flag] = false;
    }
  }
  return gated ?? access;
};
