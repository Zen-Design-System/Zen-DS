import { cornerRadiusValue, type CornerRadiusProps } from "../_shared/corners";
import { normalizeScale, scaleTokenSuffix, type ZenCornerRadius, type ZenScale, type ZenScaleInput } from "../_shared/scale";

/*
 * Image's framework-free part (the web core, src/core): ratios, fits, thumbnail shapes and sizes, the load status, and
 * what the root and the picture's parts render for a set of props. React's Image and Thumbnail and the Vue port both draw
 * from it (tools/code-languages/vue-parity.mjs).
 */

export const imageRatios = ["1:1", "4:3", "3:2", "16:9", "3:4"] as const;
export type ImageRatioName = (typeof imageRatios)[number];
/** A named ratio, or width ÷ height as a number (e.g. 2.35). */
export type ImageRatio = ImageRatioName | number;
export const imageFits = ["cover", "contain"] as const;
export type ImageFit = (typeof imageFits)[number];
export type ImageStatus = "loading" | "loaded" | "error";

export const thumbnailShapes = ["rounded", "circle", "square"] as const;
export type ThumbnailShape = (typeof thumbnailShapes)[number];
/** Figma Image-Size steps: 3xs 16 · 2xs 20 · xs 24 · sm 32 · md 40 · lg 48 · xl 56 · 2xl 80 · 3xl 112 (compact density). */
export type ThumbnailSize = ZenScaleInput;

/** What the browser reported for one `src`: a status that belongs to an older `src` no longer counts. */
export type ImageLoadResult = { src: string; status: "loaded" | "error" };

/** Load state of `src`: loading until the browser reports load or error for this very `src`. */
export const imageStatusOf = (src: string | undefined, result: ImageLoadResult | null): ImageStatus =>
  !src ? "loading" : result?.src === src ? result.status : "loading";

/**
 * The result of an `<img>` that already settled before the component listened (a cached picture, or one that failed
 * early): decoded → loaded, else error. Null while it is still loading.
 */
export function settledImage(src: string | undefined, img: { complete: boolean; naturalWidth: number } | null): ImageLoadResult | null {
  if (!src || !img || !img.complete) return null;
  return { src, status: img.naturalWidth > 0 ? "loaded" : "error" };
}

export const imageRatioValue = (ratio: ImageRatio | undefined) => ratio === undefined ? undefined : typeof ratio === "number" ? String(ratio) : ratio.replace(":", " / ");

/** The picture's parts: the `<img>` (until it fails), the Skeleton while loading, the neutral placeholder on error. */
export function imageMediaModel({ src, alt, status }: { src?: string; alt: string; status: ImageStatus }) {
  return {
    showsImage: Boolean(src) && status !== "error",
    showsSkeleton: status === "loading",
    showsFallback: status === "error",
    /** The placeholder's own attributes: it carries the alt text as an image when there is one, else hides. */
    fallbackAttributes: { role: alt ? "img" : undefined, "aria-label": alt || undefined, "aria-hidden": alt ? undefined : true } as const,
  };
}

export type ImageRootInput = CornerRadiusProps & { ratio?: ImageRatio; fit: ImageFit; frame: boolean; radius: ZenCornerRadius; status: ImageStatus };

/** Image's root: `data-*` and the ratio / radius variables. */
export function imageRootModel({ ratio, fit, frame, radius, radiusTopLeft, radiusTopRight, radiusBottomRight, radiusBottomLeft, status }: ImageRootInput) {
  return {
    attributes: { "data-status": status, "data-fit": fit, "data-ratio": ratio === undefined ? undefined : "true", "data-frame": frame ? undefined : "none" } as const,
    vars: { "--zen-image-ratio": imageRatioValue(ratio), "--zen-image-radius": cornerRadiusValue(radius, { radiusTopLeft, radiusTopRight, radiusBottomRight, radiusBottomLeft }) },
  };
}

/** Radius per size for shape="rounded", following Avatar/Single (Square): 4 → 8 → 12 → 16 → 20 → 28. */
export const thumbnailRadius: Record<ZenScale, string> = {
  "3xs": "var(--zen-corner-radius-xsmall, 4px)",
  "2xs": "var(--zen-corner-radius-xsmall, 4px)",
  xs: "var(--zen-corner-radius-xsmall, 4px)",
  sm: "var(--zen-corner-radius-small, 8px)",
  md: "var(--zen-corner-radius-base, 12px)",
  lg: "var(--zen-corner-radius-base, 12px)",
  xl: "var(--zen-corner-radius-large, 16px)",
  "2xl": "var(--zen-corner-radius-xlarge, 20px)",
  "3xl": "var(--zen-corner-radius-3-xlarge, 28px)",
};

/** Thumbnail's root: `data-*` and the size / radius variables (an unknown size sets neither). */
export function thumbnailModel({ size, shape, status }: { size: ThumbnailSize; shape: ThumbnailShape; status: ImageStatus }) {
  const step = normalizeScale(size) as ZenScale;
  const known = step in scaleTokenSuffix;
  return {
    attributes: { "data-status": status, "data-size": known ? step : undefined, "data-shape": shape } as const,
    vars: {
      "--zen-thumbnail-size": known ? `var(--zen-image-size-${scaleTokenSuffix[step]})` : undefined,
      "--zen-image-radius": shape === "circle" ? "var(--zen-corner-radius-rounded, 1000px)" : shape === "square" ? "0" : known ? thumbnailRadius[step] : undefined,
    },
  };
}
