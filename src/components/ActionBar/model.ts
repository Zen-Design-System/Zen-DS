/*
 * ActionBar's framework-free part (the web core, src/core): positions, directions and surfaces, the buttons' size and
 * default levels, and the root's role. React's ActionBar and the Vue port both draw from it
 * (tools/code-languages/vue-parity.mjs).
 */

export const actionBarPositions = ["sticky", "fixed", "static"] as const;
export type ActionBarPosition = (typeof actionBarPositions)[number];
export const actionBarDirections = ["vertical", "horizontal"] as const;
export type ActionBarDirection = (typeof actionBarDirections)[number];
export const actionBarSurfaces = ["default", "alt", "glass", "none"] as const;
export type ActionBarSurface = (typeof actionBarSurfaces)[number];

/** A horizontal bar narrower than this (a phone, a narrow panel) splits its Large buttons over the width. */
export const actionBarNarrowWidth = 480;

/** The bar's measured width is a phone's (0 = not laid out yet: not narrow). */
export const actionBarNarrow = (width: number) => width > 0 && width < actionBarNarrowWidth;

/** Phone-width bars keep the Large touch size in both directions; only a wide horizontal bar uses Medium. */
export const actionBarButtonSize = (direction: ActionBarDirection, narrow: boolean): "md" | "lg" => (direction === "vertical" || narrow ? "lg" : "md");

/** The level each built-in action takes when it names none. */
export const actionBarDefaultLevels = { primary: "primary", secondary: "tertiary" } as const;

/** A named bar (aria-label / aria-labelledby) is a group. */
export const actionBarRole = (ariaLabel: unknown, ariaLabelledby: unknown) => (ariaLabel || ariaLabelledby ? "group" : undefined);
