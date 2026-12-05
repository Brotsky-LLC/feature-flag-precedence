# Feature Flag Precedence for multi-tenant apps

`@brotskyllc/feature-flag-precedence` is a TypeScript library for deciding whether a feature is enabled for a tenant at a particular time. It combines global defaults, plan grants, scheduled changes, tenant overrides, and kill switches.

[npm package](https://www.npmjs.com/package/@brotskyllc/feature-flag-precedence) · [License](./LICENSE)

<p>
  <a href="https://www.prlane.com/"><img src="https://www.prlane.com/brand/prlane/prlane-symbol-dark.png" alt="" height="24" align="absmiddle"> Proudly uses PRLane</a>
  &nbsp;·&nbsp;
  <a href="https://www.brotskydesigns.com/"><img src="https://www.brotskydesigns.com/apple-touch-icon.png" alt="" height="24" align="absmiddle"> By Brotsky, LLC</a>
</p>

- **Precedence**: global default, tenant override (with expiry), paid-plan
  grant, and an optional "global off wins" kill switch.
- **Scheduled changes**: a value that flips at a set time, read lazily, so no
  cron has to fire at that instant.
- **Parents**: a tab or add-on is off whenever the module it belongs to is off.
- **Bitmask**: a compact, URL-safe encoding of which flags are on, for a
  cookie, header or cache key, that survives adding and retiring flags.
- **Governance**: a `flag-notes` CLI that fails CI when a flag does not say
  what kind it is and when it should be removed.

No runtime dependencies. MIT licensed.

## Used by

<p>
  <a href="https://www.myguardforce.com/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://www.myguardforce.com/myguardforce-logo-dark.svg"><img src="https://www.myguardforce.com/myguardforce-logo.png" alt="" height="24" align="absmiddle"></picture> MyGuardForce</a>
</p>

MyGuardForce uses the original feature flag rules to resolve tenant access.

## Install

```sh
npm install @brotskyllc/feature-flag-precedence
```

Ships compiled ESM with type declarations. Node 18+, Bun and any bundler.

## Precedence

```ts
import { resolveFlag } from "@brotskyllc/feature-flag-precedence";

const on = resolveFlag({
  definition: {
    value: false,                 // the global default
    scheduledChangeAt: new Date("2027-01-15T08:00:00Z"),
    scheduledChangeValue: true,   // turns on for everyone on Jan 15
    allowOverride: true,          // tenants may be switched individually
    globalOffWins: false,
  },
  override: {                     // this tenant's row, or null
    value: true,
    scheduledChangeAt: null,
    scheduledChangeValue: null,
    expiresAt: new Date("2026-12-31T00:00:00Z"),
  },
  planGrants: tenantPlan.includes("REPORTS"),
  now,                            // pass one clock for a whole batch
});
```

The rules, in order:

1. Every value (the default and the override) first goes through its scheduled
   change: once `scheduledChangeAt` has passed, `scheduledChangeValue` is the
   value.
2. An override counts only when `allowOverride` is true and it has not reached
   `expiresAt`.
3. With `globalOffWins`, the global default is a kill switch: the flag is on
   only when the default is on **and** (the override, or else the plan) says on.
4. Otherwise a counting override decides.
5. Otherwise the plan and the default decide: either one is enough, or both are
   needed when `requireLaunchForPlan` is set (a launch gate for paid features).

`isOverrideDecisive` and `resolveScheduledValue` are exported too, for when you
need to explain *why* a flag resolved the way it did.

## Parents

```ts
import { applyParentGates, expandWithAncestors } from "@brotskyllc/feature-flag-precedence";

const parentOf = { REPORTS_EXPORT: "REPORTS", REPORTS_SCHEDULED: "REPORTS_EXPORT" } as const;

// Evaluate every ancestor too, so the gate can see them.
const needed = expandWithAncestors(["REPORTS_SCHEDULED"], parentOf);

const access = applyParentGates({ REPORTS: false, REPORTS_EXPORT: true, REPORTS_SCHEDULED: true }, parentOf);
// => { REPORTS: false, REPORTS_EXPORT: false, REPORTS_SCHEDULED: false }
```

Only an explicit `false` gates a child; a parent you did not evaluate leaves it
alone. Register a parent only when every reader of the child already requires
the parent, so the gate never changes behaviour it should not.

## Bitmask

```ts
import { encodeFlagMask, decodeFlagMask } from "@brotskyllc/feature-flag-precedence";

const ORDER = ["REPORTS", "NEW_EDITOR", "OLD_SEARCH", "BILLING_V2"] as const;
const RETIRED = ["OLD_SEARCH"] as const;

const mask = encodeFlagMask([{ flag: "REPORTS", enabled: true }], ORDER); // "AQ"
decodeFlagMask(mask!, ORDER, RETIRED);
```

`ORDER` must only grow: append new flags at the end and keep retired ones in
place (listed in `retired`) so masks issued before a deploy still decode after
it. Freeze the order when you cut a release; don't hand-edit it.

## Governance: `flag-notes`

Flags pile up. Each flag carries two comments right above it in your enum (a
Prisma enum, a TypeScript union, any file with one flag per line):

```prisma
enum FeatureFlag {
  // Kind: module
  // Retire when: Never: reporting is a paid module.
  REPORTS

  // Kind: rollout
  // Retire when: every tenant has had the new editor for 30 days.
  NEW_EDITOR
}
```

Kinds are `module`, `tab`, `add-on`, `rollout` and `platform switch`
(`DEFAULT_FLAG_KINDS`; pass your own `kinds` to `evaluateFlagNotes`). A flag
that stays forever says why with `Never: <reason>`.

```sh
npm exec -- flag-notes prisma/schema/featureFlag.prisma --baseline flag-notes-baseline.json
```

The baseline is a JSON array of flags that predate the rule. It only shrinks:
the check fails when a flag is missing its notes, uses an unknown kind, or is
still listed in the baseline after it gained notes (or was deleted).

## Development

```sh
bun install
bun test test
bun run typecheck
```

## Frequently asked questions

### Where are feature flags stored?

Keep flags and overrides in your application’s existing database, configuration store, or files. Pass the definitions, tenant inputs, and current time to the resolver.

## License

MIT © Brotsky, LLC
