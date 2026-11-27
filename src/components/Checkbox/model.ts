import { typographyStyles } from "../../tokens/typography.generated";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";

/*
 * Checkbox's and CheckboxMarkIndicator's framework-free part (the web core, src/core): states, sides, the label
 * placeholder, what the root, the mark and the input render for a set of props. React's components and the Vue port
 * both draw from it (tools/code-languages/vue-parity.mjs).
 */

export const checkboxStates = ["default", "hover", "focus", "disabled"] as const;
export type CheckboxState = (typeof checkboxStates)[number];
export type CheckboxSide = "left" | "right";

/**
 * The visible label: `label`, else Figma's demo placeholder "Content label" (English on purpose) when nothing names the
 * checkbox; a mark-only checkbox named by `aria-label` shows no text.
 */
export const checkboxLabel = <T>(label: T | undefined, ariaLabel: string | undefined): T | "Content label" | undefined => label ?? (ariaLabel ? undefined : "Content label");

/** The input's name: `aria-label`, else a text label. */
export const checkboxInputName = (ariaLabel: string | undefined, label: unknown) => ariaLabel ?? (typeof label === "string" ? label : undefined);

/**
 * The root for its props: disabled (`disabled` or State=Disabled) and the `data-*` attributes. Indeterminate ("some
 * selected") shows as checked whatever `checked` is.
 */
export function checkboxModel({ checked, indeterminate, state, disabled, side }: { checked: boolean; indeterminate: boolean; state: CheckboxState; disabled: boolean; side: CheckboxSide }) {
  const isDisabled = disabled || state === "disabled";
  return {
    disabled: isDisabled,
    attributes: {
      "data-side": side,
      "data-state": isDisabled ? "disabled" : state,
      "data-checked": checked || indeterminate ? "true" : "false",
      "data-indeterminate": indeterminate ? "true" : "false",
    },
  };
}

/** The mark's icon: the minus while indeterminate, the check while checked, none while off. */
export const checkboxMarkIcon = (checked: boolean, indeterminate: boolean): "icon-minus-line" | "icon-check-line" | undefined => (indeterminate ? "icon-minus-line" : checked ? "icon-check-line" : undefined);

/** .Primitives/Checkbox/Content: the label (Body/Base Regular, Bold with `bold`) and the caption (Caption/Regular). */
export const checkboxLabelClass = (bold: boolean) => `zen-checkbox__label ${typographyStyles[bold ? "Body/Base/Bold" : "Body/Base/Regular"]}`;
export const checkboxCaptionClass = `zen-checkbox__caption ${typographyStyles["Caption/Regular"]}`;

/** CheckboxMarkIndicator's root: checked while checked or indeterminate, Disabled when disabled. */
export const checkboxMarkModel = ({ checked, indeterminate, disabled }: { checked: boolean; indeterminate: boolean; disabled: boolean }) => ({
  "data-checked": checked || indeterminate ? "true" : "false",
  "data-disabled": disabled ? "true" : undefined,
});
