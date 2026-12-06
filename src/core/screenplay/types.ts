/** One line of speech inside a dialogue block. */
export interface DialogueLine {
  character: string;
  /** Extension such as V.O., O.S., CONT. (without parentheses). */
  extension?: string;
  /** Acting direction, e.g. "susurra" (without parentheses). */
  parenthetical?: string;
  text: string;
}

export type ScriptElement =
  | { kind: 'action'; text: string }
  | { kind: 'dialogue'; line: DialogueLine }
  | { kind: 'transition'; text: string }
  | { kind: 'silent'; text: string }
  | { kind: 'insert'; text: string };

export interface ParsedScene {
  /** Scene heading (INT./EXT.), or null for text before the first heading. */
  heading: string | null;
  elements: ScriptElement[];
}
