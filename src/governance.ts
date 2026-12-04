/**
 * Flag governance: every flag says what kind it is and when it should be
 * removed, in a comment right above it in the Prisma enum (or any file that
 * lists one flag per line):
 *
 *   // Kind: rollout
 *   // Retire when: every tenant has had the new editor for 30 days.
 *   NEW_EDITOR
 *
 * A flag that stays forever says why: `// Retire when: Never: <reason>`.
 * Flags that predate the rule go in a baseline list that only shrinks.
 */

/** The five kinds. A tab or add-on rides on a parent module. */
export const DEFAULT_FLAG_KINDS = [
  "module",
  "tab",
  "add-on",
  "rollout",
  "platform switch",
] as const;

export interface FlagNote {
  flag: string;
  kind: string | null;
  retireWhen: string | null;
}

export interface FlagNoteProblems {
  /** No complete note and not in the baseline. */
  missing: string[];
  /** A `Kind:` that is not one of the allowed kinds. */
  invalidKind: string[];
  /** In the baseline but now complete, or no longer a flag: remove it. */
  stale: string[];
}

const DEFAULT_VALUE_LINE = /^ {2}([A-Z][A-Z0-9_]*)\s*$/;
const KIND_LINE = /^Kind:\s*(.*)$/i;
const RETIRE_LINE = /^Retire when:\s*(.*)$/i;
const PLACEHOLDER = /^(tbd|todo|n\/a|none|unknown|\?+|\.+)$/i;

const readNote = (flag: string, commentLines: readonly string[]): FlagNote => {
  const note: FlagNote = { flag, kind: null, retireWhen: null };
  let continuing = false;
  for (const line of commentLines) {
    const kind = KIND_LINE.exec(line);
    const retire = RETIRE_LINE.exec(line);
    if (kind) {
      note.kind = (kind[1] ?? "").trim();
      continuing = false;
    } else if (retire) {
      note.retireWhen = (retire[1] ?? "").trim();
      continuing = true;
    } else if (continuing && /^\s+\S/.test(line)) {
      note.retireWhen = `${note.retireWhen ?? ""} ${line.trim()}`.trim();
    } else {
      continuing = false;
    }
  }
  return note;
};

/**
 * Reads each flag and the `//` comment block directly above it. `///` doc
 * comments are skipped; any other line resets the block.
 */
export const parseFlagNotes = (
  source: string,
  valueLine: RegExp = DEFAULT_VALUE_LINE
): FlagNote[] => {
  const notes: FlagNote[] = [];
  let comment: string[] = [];
  for (const line of source.split("\n")) {
    const trimmed = line.trim();
    const value = valueLine.exec(line);
    if (value?.[1]) {
      notes.push(readNote(value[1], comment));
      comment = [];
    } else if (trimmed.startsWith("///")) {
      // documentation comment: neither part of the note nor a reset
    } else if (trimmed.startsWith("//")) {
      comment.push(trimmed.replace(/^\/\/ ?/, ""));
    } else {
      comment = [];
    }
  }
  return notes;
};

const isRealSentence = (text: string) =>
  /\S\s+\S/.test(text.trim()) && !PLACEHOLDER.test(text.trim());

export const isFlagNoteComplete = (
  note: FlagNote,
  kinds: readonly string[] = DEFAULT_FLAG_KINDS
): boolean =>
  note.kind !== null &&
  kinds.includes(note.kind) &&
  note.retireWhen !== null &&
  isRealSentence(note.retireWhen);

/** Compares the notes with the baseline of flags that predate the rule. */
export const evaluateFlagNotes = ({
  notes,
  baseline = [],
  kinds = DEFAULT_FLAG_KINDS,
}: {
  notes: readonly FlagNote[];
  baseline?: readonly string[];
  kinds?: readonly string[];
}): FlagNoteProblems => {
  const result: FlagNoteProblems = { missing: [], invalidKind: [], stale: [] };
  const exempt = new Set(baseline);
  const present = new Set(notes.map((note) => note.flag));
  for (const note of notes) {
    if (note.kind !== null && !kinds.includes(note.kind)) {
      result.invalidKind.push(note.flag);
    } else if (isFlagNoteComplete(note, kinds)) {
      if (exempt.has(note.flag)) result.stale.push(note.flag);
    } else if (!exempt.has(note.flag)) {
      result.missing.push(note.flag);
    }
  }
  for (const flag of exempt) {
    if (!present.has(flag) && !result.stale.includes(flag)) result.stale.push(flag);
  }
  return result;
};

export const hasFlagNoteProblems = (result: FlagNoteProblems): boolean =>
  result.missing.length > 0 ||
  result.invalidKind.length > 0 ||
  result.stale.length > 0;
