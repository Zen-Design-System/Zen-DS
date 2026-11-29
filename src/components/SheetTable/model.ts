/*
 * SheetTable's framework-free part (web core, plan docs/research/code-languages-plan-2026-10-03.md §3.C): the cell
 * contents a column draws from its rows, how a cell reads its row, the rows' default ids and how SheetKeys splits a
 * shortcut. React's SheetTable.tsx and the Vue port both draw from it.
 */

/** Figma Table/Sheet/Cell Content: Primitives/Table/Cell/Text-Cell, .Primitives/Table/Sheet/Code or Key chips. */
export const sheetTableContents = ["text", "code", "keys"] as const;
export type SheetTableContent = (typeof sheetTableContents)[number];

/**
 * The words a column without a `cell` draws for a row: the row's `field` (default: the column's id) as text, or null
 * when the row has no value there (missing, null or empty).
 */
export function sheetTableCellText(column: { id: string; field?: string }, row: unknown): string | null {
  const value = row !== null && typeof row === "object" ? (row as Record<string, unknown>)[column.field ?? column.id] : undefined;
  if (value === undefined || value === null || value === "") return null;
  return String(value);
}

/** A row's default id: its own `id` field (a string or a number), else its position (`row-<index>`). */
export function sheetTableRowId(row: unknown, index: number): string {
  const own = row !== null && typeof row === "object" ? (row as { id?: unknown }).id : undefined;
  return typeof own === "string" || typeof own === "number" ? String(own) : `row-${index}`;
}

/** The words between keys that SheetKeys draws as separators (not as keys). */
const SEPARATOR = /^\s*(\+|\/|then)\s*$/;

/** One part of a written shortcut: a key, or a separator between keys (`+`, `/`, `then`). */
export type SheetKeysPart = { text: string; separator: boolean };

/**
 * A shortcut written as text ("Shift + Tab / Tab", "G then I") split into its keys and the separators between them:
 * `+` joins keys pressed together, `/` separates alternatives, `then` a sequence.
 */
export function sheetKeysParts(value: string): SheetKeysPart[] {
  return value.split(/(\s*[+/]\s*|\s+then\s+)/).filter((part) => part.trim()).map((part) => ({ text: part.trim(), separator: SEPARATOR.test(part) }));
}
