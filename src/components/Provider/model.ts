/*
 * ZenProvider's framework-free part (the web core, src/core): the mode axes, how a provider resolves its modes against
 * the OS and its parent, the data-* attributes it writes, the context it gives its descendants and the sync onto <html>.
 * React's ZenProvider.tsx and the Vue port both draw from it.
 */
import { tokenModes } from "../../tokens/modes.generated";
import { resolveZenLabels, type ZenLabelOverrides, type ZenLabels } from "../_shared/labels";

/**
 * Token mode axes (Figma variable modes). Each maps to a `data-*` attribute that tokens.css reads. The lists come from
 * the collections' modes (src/tokens/modes.generated.ts, written by tokens:build): a mode added in Figma or in Zen
 * Studio's Variables is a value here after the next build. `system` (theme) and `auto` (breakpoint) are ZenProvider's own.
 */
export const zenThemes = [...tokenModes.theme, "system"] as const;
export const zenComponentThemes = tokenModes.componentTheme;
export const zenDensities = tokenModes.density;
export const zenRadii = tokenModes.radius;
export const zenEmphases = tokenModes.emphasis;
export const zenBreakpoints = ["auto", ...tokenModes.breakpoint] as const;
export const zenTypographies = tokenModes.typography;
export const zenBrands = tokenModes.brand;
/** Contrast (Global Colors mode Zen-High-Contrast). `system` follows the OS Increase Contrast setting (prefers-contrast: more). */
export const zenContrasts = ["standard", "high", "system"] as const;

export type ZenTheme = (typeof zenThemes)[number];
export type ZenComponentTheme = (typeof zenComponentThemes)[number];
export type ZenDensity = (typeof zenDensities)[number];
export type ZenRadius = (typeof zenRadii)[number];
export type ZenEmphasis = (typeof zenEmphases)[number];
export type ZenBreakpoint = (typeof zenBreakpoints)[number];
export type ZenTypography = (typeof zenTypographies)[number];
export type ZenBrand = (typeof zenBrands)[number];
export type ZenContrast = (typeof zenContrasts)[number];

/** What a provider gives its descendants (React: ZenContextValue in _shared/zen-context.ts, the same shape). */
export interface ZenProviderContext {
  /** Resolved colour mode (`system` already resolved). */
  theme?: "light" | "dark";
  componentTheme?: ZenComponentTheme;
  density?: ZenDensity;
  radius?: ZenRadius;
  emphasis?: ZenEmphasis;
  breakpoint?: Exclude<ZenBreakpoint, "auto">;
  typography?: ZenTypography;
  brand?: ZenBrand;
  /** Resolved contrast (`system` already resolved). */
  contrast?: "standard" | "high";
  locale?: string;
  /** Built-in component text for `locale`, with the providers' `labels` overrides. */
  labels?: ZenLabels;
  /** The `labels` overrides of this provider and its ancestors. */
  labelOverrides?: ZenLabelOverrides;
}

/** The mode props a provider resolves (`breakpoint` as zenProviderBreakpoint returns it). */
export type ZenProviderModeProps = {
  theme?: ZenTheme;
  componentTheme?: ZenComponentTheme;
  density?: ZenDensity;
  radius?: ZenRadius;
  emphasis?: ZenEmphasis;
  breakpoint?: ZenBreakpoint;
  typography?: ZenTypography;
  brand?: ZenBrand;
  contrast?: ZenContrast;
};

/** What the OS says, from the media queries zenProviderQueries asks for (undefined: not asked, or not known yet). */
export type ZenProviderMedia = { prefersDark?: boolean; prefersMoreContrast?: boolean; isMobile?: boolean; isTablet?: boolean };

/** The breakpoint a provider works with: its own, else `auto` on the outermost provider (nested ones inherit). */
export const zenProviderBreakpoint = (requested: ZenBreakpoint | undefined, nested: boolean): ZenBreakpoint | undefined =>
  requested ?? (nested ? undefined : "auto");

/** The media queries a provider follows for these props, each null while the prop does not need it. */
export const zenProviderQueries = ({ theme, contrast, breakpoint }: Pick<ZenProviderModeProps, "theme" | "contrast" | "breakpoint">) => ({
  dark: theme === "system" ? "(prefers-color-scheme: dark)" : null,
  moreContrast: contrast === "system" ? "(prefers-contrast: more)" : null,
  mobile: breakpoint === "auto" ? "(max-width: 743.98px)" : null,
  tablet: breakpoint === "auto" ? "(max-width: 1023.98px)" : null,
});

/**
 * The provider's resolved modes (`system` and `auto` resolved through `media`) and the data-* attributes tokens.css
 * reads on its root. `parentTheme` is the nearest provider's resolved theme: a contrast scope re-declares it.
 */
export function zenProviderModes(props: ZenProviderModeProps, parentTheme: "light" | "dark" | undefined, { prefersDark, prefersMoreContrast, isMobile, isTablet }: ZenProviderMedia) {
  const { theme, contrast, breakpoint } = props;
  const resolvedTheme = theme === "system" ? (prefersDark ? "dark" : "light") : theme;
  const resolvedContrast = contrast === "system" ? (prefersMoreContrast ? "high" : "standard") : contrast;
  const resolvedBreakpoint = breakpoint === "auto"
    ? (isMobile ? "mobile" : isTablet ? "tablet" : isMobile === undefined ? undefined : "desktop")
    : breakpoint;
  const attributes = {
    "data-brand": props.brand,
    // The colour tokens resolve where a mode is declared, so a contrast scope re-declares the theme's colours too.
    "data-theme": resolvedTheme ?? (resolvedContrast ? parentTheme ?? "light" : undefined),
    "data-contrast": resolvedContrast,
    "data-component-theme": props.componentTheme,
    "data-density": props.density,
    "data-radius": props.radius,
    "data-emphasis": props.emphasis,
    "data-breakpoint": resolvedBreakpoint,
    "data-typography": props.typography,
  };
  return { theme: resolvedTheme, contrast: resolvedContrast, breakpoint: resolvedBreakpoint, attributes };
}

/** Label overrides stack from the outer providers inward (a nested provider that only changes `locale` keeps them). */
export const mergeLabelOverrides = (outer?: ZenLabelOverrides, inner?: ZenLabelOverrides): ZenLabelOverrides | undefined =>
  !inner ? outer : !outer ? inner : { ...outer, ...inner, richText: { ...outer.richText, ...inner.richText }, holdActions: { ...outer.holdActions, ...inner.holdActions }, opinion: { ...outer.opinion, ...inner.opinion } };

/** The provider's own modes, resolved, as it hands them down. */
export type ZenProviderOwn = Omit<ZenProviderContext, "labels" | "labelOverrides"> & { labels?: ZenLabelOverrides };

/** The context a provider gives its descendants: its parent's, with its own set modes over it. */
export function zenProviderContext<C extends ZenProviderContext>(parent: C | null, own: ZenProviderOwn): C {
  const { theme, componentTheme, density, radius, emphasis, breakpoint, typography, brand, contrast, locale, labels } = own;
  return {
    ...parent,
    ...(theme ? { theme } : {}),
    ...(componentTheme ? { componentTheme } : {}),
    ...(density ? { density } : {}),
    ...(radius ? { radius } : {}),
    ...(emphasis ? { emphasis } : {}),
    ...(breakpoint ? { breakpoint } : {}),
    ...(typography ? { typography } : {}),
    ...(brand ? { brand } : {}),
    ...(contrast ? { contrast } : {}),
    ...(locale ? { locale } : {}),
    // Labels follow the nearest locale; overrides stack from the outer providers inward.
    ...(locale || labels ? (() => {
      const labelOverrides = mergeLabelOverrides(parent?.labelOverrides, labels);
      return { labelOverrides, labels: resolveZenLabels(locale ?? parent?.locale, labelOverrides) };
    })() : {}),
  } as C;
}

/** Whether a provider writes its modes onto <html>: `syncDocument`, else when it is the outermost provider and paints. */
export const zenProviderSyncsDocument = (syncDocument: boolean | undefined, nested: boolean, paint: boolean) => syncDocument ?? (!nested && paint);

/**
 * Writes the set attributes (and the colour scheme) onto <html>, so the page background (reset.css) and anything
 * portalled to <body> follow them; returns what puts the previous values back.
 */
export function syncDocumentModes(attributes: Record<string, string | undefined>, theme: "light" | "dark" | undefined): () => void {
  const html = document.documentElement;
  const previous = new Map<string, string | null>();
  for (const [name, attributeValue] of Object.entries(attributes)) {
    if (!attributeValue) continue;
    previous.set(name, html.getAttribute(name));
    html.setAttribute(name, attributeValue);
  }
  const previousScheme = html.style.colorScheme;
  if (theme) html.style.colorScheme = theme;
  return () => {
    for (const [name, attributeValue] of previous) {
      if (attributeValue === null) html.removeAttribute(name);
      else html.setAttribute(name, attributeValue);
    }
    html.style.colorScheme = previousScheme;
  };
}
