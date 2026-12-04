import { describe, expect, test } from "bun:test";
import { evaluateFlagNotes, hasFlagNoteProblems, parseFlagNotes } from "../src/governance";

const ENUM = `enum FeatureFlag {
  // Kind: module
  // Retire when: Never: billing depends on it.
  REPORTS

  /// A doc comment does not break the note.
  // Kind: rollout
  // Retire when: every tenant has had the new editor
  //   for at least thirty days.
  NEW_EDITOR

  // Kind: experiment
  // Retire when: the test ends.
  BAD_KIND

  // Retire when: TBD
  PLACEHOLDER

  LEGACY
}`;

describe("flag governance notes", () => {
  test("parses kinds and multi-line retire notes", () => {
    const notes = parseFlagNotes(ENUM);
    expect(notes.map((n) => n.flag)).toEqual(["REPORTS", "NEW_EDITOR", "BAD_KIND", "PLACEHOLDER", "LEGACY"]);
    expect(notes[1]).toEqual({
      flag: "NEW_EDITOR",
      kind: "rollout",
      retireWhen: "every tenant has had the new editor for at least thirty days.",
    });
  });

  test("reports missing, invalid and stale entries against a baseline", () => {
    const result = evaluateFlagNotes({
      notes: parseFlagNotes(ENUM),
      baseline: ["LEGACY", "REPORTS", "GONE"],
    });
    expect(result).toEqual({
      missing: ["PLACEHOLDER"],
      invalidKind: ["BAD_KIND"],
      stale: ["REPORTS", "GONE"],
    });
    expect(hasFlagNoteProblems(result)).toBe(true);
  });
});
