import type { TypographyStyleName } from "../../tokens/typography.generated";

/*
 * DashboardHeader's framework-free part (the web core, src/core): Figma's four types and what the row's root says for a
 * set of props. React's DashboardHeader and the Vue port both draw from it (tools/code-languages/vue-parity.mjs).
 */

/** Figma Type of Primitives/Dashboard/Header (4122:33402): the four rows a dashboard page header is built from. */
export const dashboardHeaderTypes = ["navigation", "main", "control-bar", "custom"] as const;
export type DashboardHeaderType = (typeof dashboardHeaderTypes)[number];

/** The control bar's Subheading is the result count ("96 results"): body text beside the filters, not a title. */
export const dashboardHeaderCountStyle: TypographyStyleName = "Body/Base/Regular";

/** The row's own attributes (not Type=Main, which is a PageHeader): its type, and whether a navigation row has a centre. */
export const dashboardHeaderAttributes = (type: DashboardHeaderType, center: boolean) => ({
  "data-type": type,
  "data-center": type === "navigation" && center ? "true" : undefined,
});
