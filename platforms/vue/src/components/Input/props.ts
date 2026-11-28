import type { PropType, VNodeChild } from "vue";
import type { IconName, InputHelpTheme, InputLayout, InputSize, InputState } from "@zen-ds/core";

/*
 * The props the Input fields share (React: CommonFieldProps). A leaf module on purpose: the fields spread these at module
 * level, and Input → Popover → Search → Input is a cycle, so they must not come from a module inside it.
 */

/** A node prop as Vue takes it: text (or a number) as the prop, anything else in the slot of the same name. */
export const nodeProp = { type: [String, Number] as PropType<string | number> };

/** CommonFieldProps (React): label, help text, the label's parts, error, size, state, Leading/Trailing, layout. */
export const commonFieldProps = {
  label: nodeProp,
  helpText: nodeProp,
  /** Figma Label `Optional` for the field label (see InputLabel). */
  labelOptional: { type: Boolean, default: false },
  /** Figma Label `Tooltip-Icon`: `true` shows the info icon; text (or the slot) also shows it as a Tooltip. */
  labelTooltip: { type: [Boolean, String] as PropType<boolean | string>, default: undefined },
  /** Figma Label `Action` (text or the `labelAction` slot). */
  labelAction: nodeProp,
  /** Figma Help-Text Theme for `helpText`: Neutral (default) · Warning · Positive · Negative. `error` always renders Negative. */
  helpTheme: { type: String as PropType<InputHelpTheme> },
  /** Figma Help-Text `Icon` axis (default on). */
  helpIcon: { type: Boolean, default: true },
  /** Figma Help-Text `Character-Limitation`: custom text (e.g. "12/100"), or `true` to count the value against `maxlength`
   *  (`false` shows none, as React's node). */
  characterLimit: { type: [Boolean, String, Number] as PropType<boolean | string | number>, default: undefined },
  error: nodeProp,
  /** Short (sm, md…) or Figma (small, medium…) spelling. */
  size: { type: String as PropType<InputSize>, default: "md" },
  state: { type: String as PropType<InputState> },
  /** Before the value: an icon name (sized to the field) or text; the `leading` slot takes any node. */
  leading: { type: String as PropType<IconName | string> },
  /** After the value: an icon name (sized to the field) or text; the `trailing` slot takes any node. */
  trailing: { type: String as PropType<IconName | string> },
  /** `stacked` (default): Label → Field → Help-Text. `inline`: Figma Input/Inline-Field, the label inside the field. */
  layout: { type: String as PropType<InputLayout> },
};

export type FieldSlots = {
  label?: () => VNodeChild;
  helpText?: () => VNodeChild;
  labelTooltip?: () => VNodeChild;
  labelAction?: () => VNodeChild;
  characterLimit?: () => VNodeChild;
  error?: () => VNodeChild;
  leading?: () => VNodeChild;
  trailing?: () => VNodeChild;
};
