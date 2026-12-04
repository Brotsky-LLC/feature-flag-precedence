#!/usr/bin/env node
/**
 * Checks the Kind / Retire when notes on a flag enum.
 *
 *   flag-notes <enum-file> [--baseline baseline.json]
 *
 * The baseline is a JSON array of flag names that predate the rule. Exits 1
 * and lists the flags to fix when anything is missing, invalid or stale.
 */
import { readFileSync } from "node:fs";
import { evaluateFlagNotes, hasFlagNoteProblems, parseFlagNotes } from "./governance";

const args = process.argv.slice(2);
const file = args.find((arg) => !arg.startsWith("--"));
const baselineIndex = args.indexOf("--baseline");
if (!file) {
  console.error("usage: flag-notes <enum-file> [--baseline baseline.json]");
  process.exit(2);
}
const baseline: string[] =
  baselineIndex >= 0 && args[baselineIndex + 1]
    ? JSON.parse(readFileSync(args[baselineIndex + 1] as string, "utf8"))
    : [];

const result = evaluateFlagNotes({
  notes: parseFlagNotes(readFileSync(file, "utf8")),
  baseline,
});
if (hasFlagNoteProblems(result)) {
  for (const flag of result.missing)
    console.error(`${flag}: add "// Kind: <kind>" and "// Retire when: <sentence>" above it`);
  for (const flag of result.invalidKind)
    console.error(`${flag}: Kind must be one of module, tab, add-on, rollout, platform switch`);
  for (const flag of result.stale)
    console.error(`${flag}: remove it from the baseline`);
  process.exit(1);
}
console.log("Every flag has a kind and a retire note.");
