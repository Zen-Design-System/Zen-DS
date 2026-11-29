import { typographyStyles } from "../../tokens/typography.generated";
import { scaleKey } from "../_shared/scale";

/*
 * Tabs' framework-free part (the web core, src/core): sizes, a tab's look for its props, the ids that pair tabs with
 * panels and the roving-tabindex keys (APG Tabs). React's Tabs and the Vue port both draw from it
 * (tools/code-languages/vue-parity.mjs).
 */

export const tabSizes = ["medium", "small", "large"] as const;
export const tabVariants = ["indicator", "subtle"] as const;
export const tabStates = ["default", "hover", "disabled"] as const;
/** Short (canonical) or long Figma spelling — both render the same. */
export type TabSize = "md" | "sm" | "lg" | "medium" | "small" | "large";
export type TabVariant = (typeof tabVariants)[number];
export type TabState = (typeof tabStates)[number];

/** One tab's look: its size key, disabled (the prop or State=Disabled), the state it shows, icon-only, the label's style. */
export function tabItemModel({ size, state, disabled, selected, hasLabel, hasIcon }: { size: TabSize; state: TabState; disabled?: boolean; selected: boolean; hasLabel: boolean; hasIcon: boolean }) {
  const isDisabled = disabled || state === "disabled";
  return {
    size: scaleKey(size, tabSizes),
    disabled: isDisabled,
    state: isDisabled ? "disabled" : state,
    iconOnly: !hasLabel && hasIcon,
    labelClass: `zen-tab__label ${typographyStyles[selected ? "Body/Base/Bold" : "Body/Base/Medium"]}`,
  };
}

/** A tab's id, `${prefix}-tab-${id}`: what its panel's aria-labelledby names and the arrow keys focus. */
export const tabId = (prefix: string, id: string) => `${prefix}-tab-${id}`;
/** A panel's id, `${prefix}-panel-${id}`: what its tab's aria-controls names. */
export const tabPanelId = (prefix: string, id: string) => `${prefix}-panel-${id}`;

/** The tab selected while uncontrolled with no default: the first one that is not disabled. */
export const tabsDefaultValue = (items: readonly { id: string; disabled?: boolean }[]) => items.find((item) => !item.disabled)?.id;

/** A tab's accessible name: its own aria-label, else its id when it shows no label (an icon-only tab). */
export const tabAriaLabel = (item: { id: string; label?: unknown; "aria-label"?: string }) =>
  item["aria-label"] ?? (!item.label && typeof item.id === "string" ? item.id : undefined);

/**
 * Roving tabindex (APG Tabs, automatic activation): the tab a key moves to and selects — ←/→ to the previous / next
 * enabled tab (wrapping), Home/End to the first / last; disabled tabs are skipped. Undefined: the key is not Tabs'.
 */
export function tabsKeyTarget<T extends { id: string; disabled?: boolean }>(items: readonly T[], current: string | undefined, key: string): T | undefined {
  const enabled = items.filter((item) => !item.disabled);
  const index = enabled.findIndex((item) => item.id === current);
  return key === "ArrowRight" ? enabled[(index + 1) % enabled.length]
    : key === "ArrowLeft" ? enabled[(index - 1 + enabled.length) % enabled.length]
      : key === "Home" ? enabled[0]
        : key === "End" ? enabled[enabled.length - 1] : undefined;
}
