import { typographyStyles } from "../../tokens/typography.generated";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";

/*
 * RadioButton's framework-free part (the web core, src/core): states, sides, the label placeholder and what the root and
 * its mark render for a set of props. React's component and the Vue port both draw from it
 * (tools/code-languages/vue-parity.mjs).
 */

export const radioStates = ["default", "hover", "focus", "disabled"] as const;
export type RadioState = (typeof radioStates)[number];
export type RadioSide = "left" | "right";

/**
 * The visible label: `label`, else Figma's demo placeholder "Content label" (English on purpose) when nothing names the
 * radio; a mark-only radio named by `aria-label` shows no text.
 */
export const radioButtonLabel = <T>(label: T | undefined, ariaLabel: string | undefined): T | "Content label" | undefined => label ?? (ariaLabel ? undefined : "Content label");

/** The input's name: `aria-label`, else a text label. */
export const radioButtonInputName = (ariaLabel: string | undefined, label: unknown) => ariaLabel ?? (typeof label === "string" ? label : undefined);

/**
 * The root for its props: disabled (`disabled` or State=Disabled) and the `data-*` attributes. An uncontrolled radio
 * stays native (`defaultChecked`), so a group sharing `name` keeps one selection, and has no `data-checked`: its visuals
 * follow `:checked` in CSS.
 */
export function radioButtonModel({ checked, defaultChecked, state, disabled, side }: { checked: boolean | undefined; defaultChecked: boolean; state: RadioState; disabled: boolean; side: RadioSide }) {
  const isDisabled = disabled || state === "disabled";
  const isChecked = checked ?? defaultChecked;
  return {
    disabled: isDisabled,
    attributes: {
      "data-side": side,
      "data-state": isDisabled ? "disabled" : state,
      "data-checked": checked === undefined ? undefined : isChecked ? "true" : "false",
    },
  };
}

/** The mark's dot (shown by CSS while checked). */
export const radioMarkIcon = "icon-circle-small-solid";

/** .Primitives/Radio-Button/Content: the label (Body/Base Regular, Bold with `bold`) and the caption (Caption/Regular). */
export const radioButtonLabelClass = (bold: boolean) => `zen-radio-button__label ${typographyStyles[bold ? "Body/Base/Bold" : "Body/Base/Regular"]}`;
export const radioButtonCaptionClass = `zen-radio-button__caption ${typographyStyles["Caption/Regular"]}`;
