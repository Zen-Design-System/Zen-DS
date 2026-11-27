import type { TypographyStyleName } from "../../tokens/typography.generated";

/*
 * DescriptionList's framework-free part (the web core, src/core): layouts, the text styles and tones of a row, the rows'
 * keys and when an inline list stacks. React's DescriptionList and the Vue port both draw from it
 * (tools/code-languages/vue-parity.mjs).
 */

export const descriptionListLayouts = ["inline", "stacked"] as const;
export type DescriptionListLayout = (typeof descriptionListLayouts)[number];

/**
 * What a DescriptionItem row draws: the term (Body/Small/Regular, Light; a total Body/Base/Bold, Strongest), the value
 * (Body/Base/Medium; a total Body/Base/Bold) and the row's data attributes.
 */
export function descriptionItemModel(emphasis: boolean, hasAction: boolean) {
  return {
    attributes: { "data-emphasis": emphasis ? "true" : undefined, "data-action": hasAction ? "true" : undefined },
    termStyle: (emphasis ? "Body/Base/Bold" : "Body/Small/Regular") as TypographyStyleName,
    termTone: emphasis ? ("strongest" as const) : ("light" as const),
    descriptionStyle: (emphasis ? "Body/Base/Bold" : "Body/Base/Medium") as TypographyStyleName,
  };
}

/** A row's key: its `id`, else the term and index when the term is a string, else the index. */
export const descriptionListKey = (item: { id?: string; term: unknown }, index: number) => item.id ?? (typeof item.term === "string" ? `${item.term}-${index}` : String(index));

/** Whether the list watches its own width: inline rows stack under `stackBelow` px (0 keeps them inline). */
export const descriptionListWatchesWidth = (layout: DescriptionListLayout, stackBelow: number) => layout === "inline" && Boolean(stackBelow);

/** Whether a list of this width stacks its inline rows (a list not laid out yet, 0 wide, does not). */
export const descriptionListNarrow = (width: number, stackBelow: number) => width > 0 && width < stackBelow;

/** The `<dl>`'s data attributes. */
export const descriptionListAttributes = (layout: DescriptionListLayout, divider: boolean, narrow: boolean) => ({
  "data-layout": layout,
  "data-stacked": layout === "inline" && narrow ? "true" : undefined,
  "data-divider": divider ? "true" : undefined,
});
