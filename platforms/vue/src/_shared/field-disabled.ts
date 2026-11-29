import { inject, provide, type InjectionKey } from "vue";

/*
 * Whether the Input field around a Leading/Trailing slot is Disabled (React: Input's FieldDisabledContext). Figma
 * Field-Only State=Disabled swaps its slots to Active=No: inside a disabled field the slot is inactive and its picker or
 * action is locked. Each field provides it from its setup; the slot reads it at render time (false outside a field).
 */
export const fieldDisabledKey: InjectionKey<() => boolean> = Symbol("zen-field-disabled");

/** Gives the slots inside this component the field's Disabled state, read at render time. */
export const provideFieldDisabled = (disabled: () => boolean) => provide(fieldDisabledKey, disabled);

/** The nearest field's Disabled state, read at render time. */
export const useFieldDisabled = (): (() => boolean) => inject(fieldDisabledKey, () => false);
