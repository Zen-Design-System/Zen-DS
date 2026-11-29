import { inject, type InjectionKey } from "vue";

/*
 * What a PropertyField row gives its value cell (React: PropertyField's PropertyFieldContext): the label's id, which
 * names the cell and its picker; the label's text, which names People's and Tags' +; and the slot for that +, which a
 * People or Tags cell fills after mount (React: a layout effect), so the row draws it after its label. Outside a row,
 * cells read null.
 */

/** People's or Tags' request for the + after the row's label: its name, what it opens, and the list it controls. */
export type PropertyAddRequest = { label: string; open: () => void; expanded: boolean; controls: string };

export interface PropertyFieldRow {
  labelId: string;
  /** The row's label when it is text, read at render time. */
  labelText: () => string | undefined;
  setAdd: (add: PropertyAddRequest | null) => void;
}

export const propertyFieldKey: InjectionKey<PropertyFieldRow> = Symbol("zen-property-field");

/** The PropertyField around a value cell, or null outside one. */
export const usePropertyFieldRow = (): PropertyFieldRow | null => inject(propertyFieldKey, null);
