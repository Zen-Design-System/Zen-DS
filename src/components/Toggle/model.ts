import { scaleKey } from "../_shared/scale";
import { typographyStyles } from "../../tokens/typography.generated";

/*
 * Toggle's and ToggleButton's framework-free part (the web core, src/core): sizes, states, themes, what the switch and
 * the labelled row render for a set of props, and the keys that flip the switch. React's components and the Vue port
 * both draw from it (tools/code-languages/vue-parity.mjs).
 */

export const toggleSizes = ["small", "medium", "large", "xlarge"] as const;
/** Figma Toggle-Button State: Default, Default-Hover (`hover`) and Disabled. Toggle (with label) exposes Default and Disabled. */
export const toggleStates = ["default", "hover", "disabled"] as const;
export const toggleThemes = ["text-first", "toggle-first"] as const;
/** CSS / Figma key (the `data-size` value). */
type ToggleSizeKey = (typeof toggleSizes)[number];
/** Short (canonical) or long Figma spelling — both render the same. */
export type ToggleSize = "sm" | "md" | "lg" | "xl" | "small" | "medium" | "large" | "xlarge";
export type ToggleState = (typeof toggleStates)[number];
export type ToggleTheme = (typeof toggleThemes)[number];

/**
 * The switch (Toggle-Button) for its props: the size key, whether it is disabled (`disabled` or State=Disabled), its
 * tab stop, whether the dot has room for an icon (XLarge only) and the root's `data-*` attributes.
 */
export function toggleButtonModel({ size, state, disabled, selected }: { size: ToggleSize; state: ToggleState; disabled?: boolean; selected: boolean }) {
  const key: ToggleSizeKey = scaleKey(size, toggleSizes);
  const isDisabled = Boolean(disabled) || state === "disabled";
  return {
    size: key,
    disabled: isDisabled,
    tabIndex: isDisabled ? -1 : 0,
    showsIcon: key === "xlarge",
    attributes: {
      "data-size": key,
      "data-selected": selected ? "true" : "false",
      "data-state": isDisabled ? "disabled" : state === "hover" ? "hover" : "default",
    },
  };
}

/** Space and Enter flip a focused switch (APG Switch); the native checkbox inside fires the change. */
export const toggleActivationKey = (key: string) => key === " " || key === "Enter";

/**
 * Toggle (the switch beside its label) for its props: the size key, the root's `data-*` attributes (State Default or
 * Disabled only) and the label's (Body/Base Regular or Bold) and caption's (Caption/Regular) classes.
 */
export function toggleModel({ size, state, disabled, bold }: { size: ToggleSize; state: ToggleState; disabled?: boolean; bold: boolean }) {
  const key: ToggleSizeKey = scaleKey(size, toggleSizes);
  const isDisabled = Boolean(disabled) || state === "disabled";
  return {
    size: key,
    attributes: { "data-size": key, "data-state": isDisabled ? "disabled" : "default" },
    labelClass: `${bold ? typographyStyles["Body/Base/Bold"] : typographyStyles["Body/Base/Regular"]} zen-toggle__label`,
    captionClass: `${typographyStyles["Caption/Regular"]} zen-toggle__caption`,
  };
}

/** The switch's name in Toggle: a text label names it, else the caller's `aria-label`. */
export const toggleName = (label: unknown, ariaLabel: string | undefined) => (typeof label === "string" ? label : ariaLabel);
