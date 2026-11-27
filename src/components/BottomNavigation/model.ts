import { typographyStyles } from "../../tokens/typography.generated";

/*
 * BottomNavigation's framework-free part (the web core, src/core): types, the Figma defaults for the selection style and
 * the action's theme, and the label's text style. React's BottomNavigation and the Vue port both draw from it
 * (tools/code-languages/vue-parity.mjs).
 */

/** Figma Bottom-Navigation/Mobile: Default (full-width bar) · Floating (Surface/Glass pill) · Floating-Glass (Liquid-Glass pill). */
export type BottomNavigationType = "default" | "floating" | "floating-glass";
/** Figma item Theme colour family. */
export type BottomNavigationTheme = "neutral" | "accent";
/** Floating item selection style (Figma Theme Neutral · Neutral-Surface · Neutral-Solid, and the Accent equivalents). */
export type BottomNavigationSelection = "subtle" | "surface" | "solid";
/** Figma .Primitives/Bottom-Navigation Theme for the floating action (Default · Primary · Accent; Glass on Floating-Glass).
 *  Unset: Primary, except on Floating-Glass, where "default" is Figma's Glass action. */
export type BottomNavigationActionTheme = "default" | "primary" | "accent";

/** Figma defaults: Floating selects on Surface (Neutral-Surface), Floating-Glass on Active/Subtle (Neutral). */
export const bottomNavigationSelection = (type: BottomNavigationType, selection: BottomNavigationSelection | undefined): BottomNavigationSelection =>
  selection ?? (type === "floating-glass" ? "subtle" : "surface");

/**
 * Figma's defaults: Floating's Action is Theme=Primary, Floating-Glass's the Glass one ("default" here), the Default
 * bar's action Primary (user 2026-10-19: "Update bottom navigation từ Figma lên Studio").
 */
export const bottomNavigationActionTheme = (type: BottomNavigationType, theme: BottomNavigationActionTheme | undefined): BottomNavigationActionTheme =>
  theme ?? (type === "floating-glass" ? "default" : "primary");

/** Figma Label: Label/Small/Medium, Bold when selected on Floating. */
export const bottomNavigationLabelClass = (floating: boolean, selected: boolean) =>
  `zen-bottom-nav__label ${typographyStyles[floating && selected ? "Label/Small/Bold" : "Label/Small/Medium"]}`;
