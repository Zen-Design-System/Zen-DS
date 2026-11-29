import { typographyStyles } from "../../tokens/typography.generated";
import type { ZenLabels } from "../_shared/labels";

/*
 * Tag's framework-free part (the web core, src/core): states, themes, and what the root, the photo, the label and the
 * remove button render for a set of props. React's Tag and the Vue port both draw from it
 * (tools/code-languages/vue-parity.mjs).
 */

export const tagStates = ["default", "hover", "focused", "error", "disabled"] as const;
export type TagState = (typeof tagStates)[number];
export type TagTheme = "text-only" | "leading-icon" | "leading-photo";

/** The label (Body/Base/Medium). */
export const tagLabelClass = `zen-tag__label ${typographyStyles["Body/Base/Medium"]}`;

/** The leading photo: Avatar 2XSmall, Photo theme on a Subtle background, decorative (the label names the tag). */
export const tagAvatar = { size: "2xsmall", theme: "photo", background: "subtle", alt: "" } as const;

/**
 * The Figma Theme (a photo wins over a leading icon), the drawn state (disabled, then error, then `state`) and whether
 * the tag itself is an action: a click handler and not disabled makes it a focusable button.
 */
export function tagModel({ photo, leading, state, error, disabled, clickable }: { photo: boolean; leading: boolean; state?: TagState; error: boolean; disabled: boolean; clickable: boolean }): {
  theme: TagTheme;
  state: TagState;
  interactive: boolean;
} {
  return {
    theme: photo ? "leading-photo" : leading ? "leading-icon" : "text-only",
    state: disabled ? "disabled" : error ? "error" : state ?? "default",
    interactive: clickable && !disabled,
  };
}

/** The remove button's name: `removeLabel`, else "Remove <label>" for a text label, else the locale's "Remove". */
export const tagRemoveName = (labels: ZenLabels, text: string | undefined, removeLabel?: string) => removeLabel ?? (text === undefined ? labels.remove : labels.removeItem(text));

/** Enter and Space activate an interactive tag (role="button"), as on a native button. */
export const tagActivationKey = (key: string) => key === "Enter" || key === " ";
