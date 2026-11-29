import { typographyStyles, type TypographyStyleName } from "../../tokens/typography.generated";
import { scaleKey } from "../_shared/scale";

/*
 * Accordion's framework-free part (the web core, src/core): sizes, themes, the text styles per size, what the root
 * renders for a set of props and the ids that tie the trigger to its panel. React's Accordion and the Vue port both draw
 * from it (tools/code-languages/vue-parity.mjs).
 */

export const accordionSizes = ["small", "medium", "large", "xlarge"] as const;
export const accordionThemes = ["divider", "box"] as const;
export const accordionContentWidths = ["title", "full"] as const;
/** CSS / Figma key (the `data-size` value). */
type AccordionSizeKey = (typeof accordionSizes)[number];
/** Short (canonical) or long Figma spelling — both render the same. */
export type AccordionSize = "sm" | "md" | "lg" | "xl" | "small" | "medium" | "large" | "xlarge";
export type AccordionTheme = (typeof accordionThemes)[number];
export type AccordionContentWidth = (typeof accordionContentWidths)[number];
export type AccordionHeadingLevel = 2 | 3 | 4 | 5 | 6;

/** Figma .Primitives/Accordion/Content Title text style per size. */
const titleStyle: Record<AccordionSizeKey, TypographyStyleName> = {
  small: "Body/Base/Bold",
  medium: "Heading/Subheading",
  large: "Heading/4",
  xlarge: "Heading/3",
};
/** Figma .Primitives/Accordion/Content/Text per size: Body/Base/Regular, Small Body/Small/Regular. */
const contentStyle: Record<AccordionSizeKey, TypographyStyleName> = {
  small: "Body/Small/Regular",
  medium: "Body/Base/Regular",
  large: "Body/Base/Regular",
  xlarge: "Body/Base/Regular",
};

/**
 * What an Accordion renders: the heading tag around the trigger, the root's data attributes, the title's and content's
 * classes, and the trigger and panel ids (from one generated id).
 */
export function accordionModel({ size, theme, contentWidth, headingLevel, expanded, id }: { size: AccordionSize; theme: AccordionTheme; contentWidth: AccordionContentWidth; headingLevel: AccordionHeadingLevel; expanded: boolean; id: string }) {
  const key = scaleKey(size, accordionSizes);
  return {
    heading: `h${headingLevel}` as "h2" | "h3" | "h4" | "h5" | "h6",
    attributes: {
      "data-size": key,
      "data-tone": theme,
      "data-content-width": contentWidth === "full" ? "full" : undefined,
      "data-expanded": expanded ? "true" : "false",
    },
    titleClass: `zen-accordion__title ${typographyStyles[titleStyle[key]]}`,
    contentClass: `zen-accordion__content ${typographyStyles[contentStyle[key]]}`,
    triggerId: `${id}-trigger`,
    panelId: `${id}-panel`,
  };
}
