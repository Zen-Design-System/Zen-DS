import { scaleKey } from "../_shared/scale";

/*
 * Card's framework-free part (the web core, src/core): themes, colours, spacings, what the root draws for a set of props
 * and the content family a Solid fill asks of its parts. React's Card and the Vue port both draw from it
 * (tools/code-languages/vue-parity.mjs).
 */

/** Figma Card Theme (6643:51021), renamed 2026-10-21 (user: "Flat hiện tại nên là default, còn flat phải là dùng đổ màu
 *  surface-flat"): `default` was `flat` (no border, no shadow), `flat-border` was Border × Surface=Flat. */
export const cardThemes = ["shadow", "default", "pale", "border", "flat-border", "on-container", "solid", "subtle"] as const;
export const cardSpacings = ["medium", "small", "xsmall"] as const;
/** Figma Card Color (6643:51021): the hue of a Pale or Solid card. */
export const cardColors = ["neutral", "brand", "cyan", "violet", "green", "yellow", "orange", "blue", "purple", "accent"] as const;
/** The colours Figma draws at Theme=Solid (15480:87472…87496; Accent 16109:23445/23454); the others render as Solid
 *  Neutral (harness card/solid-color). */
export const cardSolidColors = ["neutral", "brand", "cyan", "yellow", "orange", "accent"] as const;
/** A Figma Card Color. Pale and Subtle take the first nine (Figma has no Pale or Subtle Accent: they render as Neutral)
 *  and Solid takes cardSolidColors; the other themes ignore it. */
export type CardColor = (typeof cardColors)[number];
/** A Figma Card theme. `semi-pale` still type-checks but is deprecated: Figma dropped its gradient themes
 * (2026-10-14) and the card renders it as `pale`. */
export type CardTheme = (typeof cardThemes)[number] | "semi-pale";
/** Short (canonical) or long Figma spelling — both render the same. */
export type CardSpacing = "md" | "sm" | "xs" | "medium" | "small" | "xsmall";
/** Layer 2 fill of Shadow / Default / Border cards (Figma Card Surface): default on a Canvas/Default page, alt to suit a
 *  Canvas/Alt (white) page. A card on a Canvas/Flat page is theme="flat-border" (Surface/Flat inside a Pale frame). */
export type CardSurface = "default" | "alt";
/** The Figma Surface each theme draws (Card 6643:51021); `surface` on another theme is ignored (harness card/surface-ignored).
 *  Shadow on alt is the one code extra: it renders as Flat on Surface/Alt. */
export const cardSurfaces: Readonly<Record<(typeof cardThemes)[number], readonly CardSurface[]>> = {
  shadow: ["default", "alt"], default: ["default", "alt"], border: ["default", "alt"], "flat-border": ["default"], pale: ["default"], "on-container": ["default"], solid: ["default"], subtle: ["default"],
};

/**
 * The content family a Solid card's fill asks for (Figma variable descriptions; screen-rules §1, user 2026-10-17):
 * `inverse` on Background/Neutral/Solid, `on-accent` on Background/Accent/Solid, `on-bright` on the bright Support solids
 * (Yellow), `on-color` on any other Support solid. Null on every other card (and a selected one, which takes the Surface).
 */
export type CardContent = "inverse" | "on-accent" | "on-color" | "on-bright";

/** The family of a card's fill, from its drawn tone and colour (Card's `data-tone` / `data-color`). */
export function cardContentOf(tone: string, hue: string | undefined, active: boolean): CardContent | null {
  if (tone !== "solid" || active) return null;
  return hue === "neutral" ? "inverse" : hue === "accent" ? "on-accent" : hue === "yellow" ? "on-bright" : "on-color";
}

/**
 * What a Card draws for its props: the `data-tone` (deprecated semi-pale draws as Pale), the `data-color` (Pale, Subtle
 * and Solid only; a colour Figma does not draw on that theme falls back to Neutral), the `data-spacing` key, whether it
 * is selected, and the content family it hands its children.
 */
export function cardModel({ theme, color, spacing, selected, active }: { theme: CardTheme; color: CardColor; spacing: CardSpacing; selected?: boolean; active?: boolean }) {
  const isActive = selected ?? active ?? false;
  const tone = theme === "semi-pale" ? "pale" : theme;
  const hue = tone === "pale" || tone === "subtle" ? (color === "accent" ? "neutral" : color) : tone === "solid" ? ((cardSolidColors as readonly string[]).includes(color) ? color : "neutral") : undefined;
  return { tone, hue, spacing: scaleKey(spacing, cardSpacings), active: isActive, content: cardContentOf(tone, hue, isActive) };
}
