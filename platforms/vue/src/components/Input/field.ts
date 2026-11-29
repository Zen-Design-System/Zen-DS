import { h, type VNode, type VNodeChild } from "vue";
import {
  focusFieldFromControl, inputFieldShellModel, inputHasCharacterLimit, openFieldFromControl,
  type IconName, type InputHelpTheme, type InputLayout, type InputSizeKey, type InputState,
} from "@zen-ds/core";
import { boolAttr } from "../../_shared/attrs";
import { iconPart } from "../../_shared/icon";
import { slotContent } from "../../_shared/slots";
import { InputHelpText, InputLabel } from "./InputParts";

/*
 * The Input field shell every field draws (React: Input.tsx FieldShell, FieldLabel, FieldMessage): Label → Field →
 * Help-Text, the Leading/Trailing affordances, the read-only dash. Plus small helpers for attributes and listeners React
 * reads from its rest props. The props the fields share are in props.ts.
 */

type Slots = Record<string, ((...args: never[]) => VNodeChild) | undefined>;

/** A node prop's content: its slot wins over the prop (React: the prop is the node). */
export const part = (slots: Slots, name: string, value: unknown): VNodeChild | undefined => {
  const content = slotContent(slots[name] as (() => VNodeChild) | undefined);
  return content !== undefined ? content : (value as VNodeChild | undefined);
};

/** Hands a node to a child component: text, numbers and booleans as the prop, anything else as the slot of that name. */
export function passNode(props: Record<string, unknown>, slots: Record<string, () => VNodeChild>, name: string, value: unknown) {
  if (value === undefined || value === null) return;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") props[name] = value;
  else slots[name] = () => value as VNodeChild;
}

/** An attribute in React's spelling or the HTML one (`readOnly` / `readonly`, `maxLength` / `maxlength`). */
export const attrOf = (attrs: Record<string, unknown>, ...names: string[]) => {
  for (const name of names) if (attrs[name] !== undefined) return attrs[name];
  return undefined;
};

/** Calls a listener Vue keeps in attrs (`onInput`): one function or several. */
export function callListener(listener: unknown, ...args: unknown[]) {
  if (typeof listener === "function") listener(...args);
  else if (Array.isArray(listener)) for (const one of listener) if (typeof one === "function") one(...args);
}

/** The attrs without what a field reads itself (the value and its default, the spellings of read-only). */
export function controlAttrs(attrs: Record<string, unknown>, ...drop: string[]) {
  const out: Record<string, unknown> = {};
  const skip = new Set(["class", "value", "defaultValue", "default-value", "readonly", "readOnly", "read-only", ...drop]);
  for (const [key, value] of Object.entries(attrs)) if (!skip.has(key)) out[key] = value;
  return out;
}

export const readOnlyAttr = (attrs: Record<string, unknown>) => boolAttr(attrOf(attrs, "readOnly", "readonly", "read-only"));

/** The value a field starts with, uncontrolled (`default-value` in templates). */
export const defaultValueAttr = (attrs: Record<string, unknown>) => attrOf(attrs, "defaultValue", "default-value");

const asterisk = () => h("span", { "aria-hidden": "true" }, " *");

/** FieldLabel (React): InputLabel with the label's parts and the required asterisk; nothing without a label. */
export function fieldLabel({ id, label, required, optional, tooltip, action, disabled }: { id: string; label?: VNodeChild; required?: boolean; optional?: boolean; tooltip?: unknown; action?: unknown; disabled?: boolean }) {
  if (!label) return null;
  const props: Record<string, unknown> = { id, labelId: `${id}-label`, optional, disabled };
  const slots: Record<string, () => VNodeChild> = { default: () => [label, required ? asterisk() : null] };
  passNode(props, slots, "tooltip", tooltip);
  passNode(props, slots, "action", action);
  return h(InputLabel, props, slots);
}

/** FieldMessage (React): the error, else the help text, with the character count; nothing without any of them. */
export function fieldMessage({ id, error, helpText, helpTheme = "neutral", helpIcon = true, characterLimit }: { id: string; error?: VNodeChild; helpText?: VNodeChild; helpTheme?: InputHelpTheme; helpIcon?: boolean; characterLimit?: unknown }) {
  const hasLimit = inputHasCharacterLimit(characterLimit);
  if (!error && !helpText && !hasLimit) return null;
  const props: Record<string, unknown> = { id, theme: error ? "negative" : helpTheme, icon: helpIcon && Boolean(error ?? helpText) };
  const slots: Record<string, () => VNodeChild> = { default: () => error ?? helpText };
  if (hasLimit) passNode(props, slots, "characterLimit", characterLimit);
  return h(InputHelpText, props, slots);
}

export interface FieldShellOptions {
  id: string;
  messageId: string;
  label?: VNodeChild;
  labelOptional?: boolean;
  labelTooltip?: unknown;
  labelAction?: unknown;
  required?: boolean;
  error?: VNodeChild;
  helpText?: VNodeChild;
  helpTheme?: InputHelpTheme;
  helpIcon?: boolean;
  characterLimit?: unknown;
  size?: InputSizeKey;
  state?: InputState;
  /** An icon name or a node (React renders it with renderIcon at the affordance size). */
  leading?: unknown;
  trailing?: unknown;
  layout?: InputLayout;
  className?: unknown;
}

/** The Text-Field anatomy around a control (React: FieldShell). The field provides its Disabled state itself (field-disabled.ts). */
export function fieldShell(o: FieldShellOptions, control: VNodeChild): VNode {
  const shell = inputFieldShellModel({ size: o.size, state: o.state, error: o.error, layout: o.layout });
  const affordance = (side: "leading" | "trailing", value: unknown) => {
    const content = iconPart(undefined, value as IconName | undefined, { size: shell.iconSize });
    return value ? h("span", { class: `zen-input__affordance zen-input__affordance--${side}` }, [content]) : null;
  };
  return h("div", { class: ["zen-input-field", o.className], ...shell.rootAttributes }, [
    shell.inline ? null : fieldLabel({ id: o.id, label: o.label, required: o.required, optional: o.labelOptional, tooltip: o.labelTooltip, action: o.labelAction, disabled: shell.disabled }),
    h("div", { class: "zen-input__control", onMousedown: focusFieldFromControl, onClick: openFieldFromControl }, [
      // Inline: the label is the field's first slot (Figma Leading slot text); same id, so a Select's trigger is still named by it.
      shell.inline && o.label ? h("label", { class: shell.inlineLabelClass, for: o.id, id: `${o.id}-label` }, [o.label, o.required ? asterisk() : null]) : null,
      affordance("leading", o.leading),
      control,
      affordance("trailing", o.trailing),
      // Figma State=Read-Only: 1px INSIDE stroke with dashPattern [2,2], drawn as an SVG rect.
      shell.resolvedState === "read-only" ? h("svg", { class: "zen-input__dash", "aria-hidden": "true", focusable: "false" }, [h("rect", { width: "100%", height: "100%" })]) : null,
    ]),
    fieldMessage({ id: o.messageId, error: o.error, helpText: o.helpText, helpTheme: o.helpTheme, helpIcon: o.helpIcon, characterLimit: o.characterLimit }),
  ]);
}
