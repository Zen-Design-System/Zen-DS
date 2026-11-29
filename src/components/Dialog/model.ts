import type { ButtonLevel } from "../Button/model";
import type { IconName } from "../../icons/generated/names";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";

/*
 * Dialog, ModalForm and ModalActions without a framework (web core, plan §12): the Figma themes, directions and
 * layouts, what each action button renders and how a ModalForm is named. React's Dialog.tsx and the Vue port import it.
 * The modal behaviour itself (first focus, Tab trap, Escape, scroll lock, inert page, focus return) is modal.ts.
 */

export const dialogThemes = ["default", "info", "positive", "warning", "negative"] as const;
export type DialogTheme = (typeof dialogThemes)[number];
/** Figma .Primitives/Modal/Actions `Direction`. */
export const modalActionDirections = ["horizontal", "vertical"] as const;
export type ModalActionDirection = (typeof modalActionDirections)[number];
/** Figma Modal/Forms `Layout`. */
export const modalFormLayouts = ["basic", "1-3", "half-half", "3-4", "big"] as const;
export type ModalFormLayout = (typeof modalFormLayouts)[number];

/** Figma Modal-Icon: the icon each theme draws when `icon` is true. */
export const dialogThemeIcons: Record<DialogTheme, IconName> = {
  default: "icon-info-circle-solid",
  info: "icon-info-circle-solid",
  positive: "icon-check-circle-solid",
  warning: "icon-alert-triangle-solid",
  negative: "icon-info-hexagon-solid",
};

/** A Warning or Negative dialog interrupts (role alertdialog); the others are plain dialogs. */
export const dialogRole = (theme: DialogTheme): "alertdialog" | "dialog" => (theme === "negative" || theme === "warning" ? "alertdialog" : "dialog");

/** The three places of .Primitives/Modal/Actions. */
export type ModalActionKey = "primary" | "secondary" | "tertiary";

/** The parts of a DialogAction that decide how its button renders (the label is the framework's own node). */
export interface ModalActionLike {
  onClick?: () => void;
  level?: ButtonLevel;
  type?: "button" | "submit";
}

/**
 * What ModalActions draws for one action: its level (Primary by default in the primary place, Tertiary elsewhere),
 * whether it submits (its own `type`, else the primary when the actions submit a form), whether it gets a click handler
 * (a submit button without `onClick` only submits) and its Figma layer name (Studio overrides).
 */
export function modalActionButton(action: ModalActionLike, key: ModalActionKey, submitPrimary: boolean) {
  const submits = (action.type ?? (key === "primary" && submitPrimary ? "submit" : "button")) === "submit";
  return {
    level: action.level ?? (key === "primary" ? "primary" : "tertiary") as ButtonLevel,
    submits,
    clicks: !(submits && !action.onClick),
    layer: (key === "primary" ? "Primary" : key === "secondary" ? "Secondary" : "Tertiary") as "Primary" | "Secondary" | "Tertiary",
  };
}

/** ModalForm draws its Side-Content column only for a side node in a 1-3, Half-Half or 3-4 layout. */
export const modalFormHasSide = (hasSide: boolean, layout: ModalFormLayout) => hasSide && layout !== "basic" && layout !== "big";

/**
 * How a ModalForm panel is named: `aria-labelledby` wins, then `aria-label`, then its title (`titleId`, kept as a
 * visually hidden heading when the header is off).
 */
export function modalFormLabelling({ ariaLabel, ariaLabelledBy, hasTitle, titleId }: { ariaLabel?: string; ariaLabelledBy?: string; hasTitle: boolean; titleId: string }) {
  return {
    "aria-label": ariaLabelledBy ? undefined : ariaLabel,
    "aria-labelledby": ariaLabelledBy ?? (hasTitle && !ariaLabel ? titleId : undefined),
  };
}
