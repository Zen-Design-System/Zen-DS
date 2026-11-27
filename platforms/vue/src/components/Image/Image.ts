import { defineComponent, h, mergeProps, onMounted, shallowRef, watch, type PropType, type SlotsType, type VNodeChild } from "vue";
import {
  imageMediaModel,
  imageRootModel,
  imageStatusOf,
  settledImage,
  thumbnailModel,
  type ImageFit,
  type ImageLoadResult,
  type ImageRatio,
  type ImageStatus,
  type ThumbnailShape,
  type ThumbnailSize,
  type ZenCornerRadius,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { restAttrs } from "../../_shared/attrs";
import { slotContent } from "../../_shared/slots";
import { Icon } from "../Icon/Icon";
import { SkeletonShape } from "../Skeleton/Skeleton";
import { Text } from "../Text/Text";

export { imageFits, imageRatios, thumbnailShapes, type ImageFit, type ImageRatio, type ImageRatioName, type ImageStatus, type ThumbnailShape, type ThumbnailSize } from "@zen-ds/core";

/**
 * Load state of `src`: loading until the browser reports load or error for it (a cached or already failed picture is read
 * once the `<img>` is in the page). `imgRef` takes the `<img>`; `onLoad` / `onError` go on it beside the caller's own.
 */
function useImageStatus(src: () => string | undefined) {
  const img = shallowRef<HTMLImageElement | null>(null);
  const result = shallowRef<ImageLoadResult | null>(null);
  const sync = () => { const settled = settledImage(src(), img.value); if (settled) result.value = settled; };
  onMounted(sync);
  watch(src, sync, { flush: "post" });
  const settle = (status: ImageLoadResult["status"]) => () => { const now = src(); if (now) result.value = { src: now, status }; };
  return {
    status: (): ImageStatus => imageStatusOf(src(), result.value),
    imgRef: (element: unknown) => { img.value = element as HTMLImageElement | null; },
    onLoad: settle("loaded"),
    onError: settle("error"),
  };
}

type MediaInput = { src?: string; alt: string; loading: "lazy" | "eager"; fit: ImageFit; attrs: Record<string, unknown>; image: ReturnType<typeof useImageStatus> };

/** The picture, its Skeleton while loading and the neutral placeholder (image icon) when it fails. */
function imageMedia({ src, alt, loading, fit, attrs, image }: MediaInput): VNodeChild[] {
  const media = imageMediaModel({ src, alt, status: image.status() });
  return [
    // Native img attributes and listeners (srcset, sizes, @load…) go to the picture; its own attributes win.
    media.showsImage
      ? h("img", mergeProps(restAttrs(attrs), { ref: image.imgRef, class: "zen-image__img", src, alt, loading, decoding: "async", "data-fit": fit, onLoad: image.onLoad, onError: image.onError }))
      : null,
    media.showsSkeleton ? h(SkeletonShape, { shape: "rectangle", class: "zen-image__skeleton" }) : null,
    media.showsFallback ? h("span", { class: "zen-image__fallback", ...media.fallbackAttributes }, [h(Icon, { name: "icon-image-line", decorative: true })]) : null,
  ];
}

const loading = { type: String as PropType<"lazy" | "eager">, default: "lazy" };
const fit = { type: String as PropType<ImageFit>, default: "cover" };
const radiusCorner = { type: String as PropType<ZenCornerRadius> };

/**
 * A responsive picture in a ratio frame (React: components/Image): Skeleton while it loads, a neutral placeholder with an
 * image icon when it fails (the alt text stays available to screen readers), and an optional figure caption (`caption`
 * text or slot). `class` and `style` go to the root (figure or div); other attributes and listeners (`srcset`, `@load`)
 * go to the `<img>`.
 *
 *   <Image :src="photo" alt="Snowy rooftops of the old town" ratio="16:9" caption="Old town, January" />
 */
export const Image = defineComponent({
  name: "Image",
  inheritAttrs: false,
  props: {
    /** Image URL. While it is undefined (the URL is still being fetched) the Skeleton shows. */
    src: { type: String },
    /** Required text alternative: what the picture shows, in context. "" only for a decorative picture. */
    alt: { type: String, required: true },
    /** Frame ratio (width : height): "1:1" · "4:3" · "3:2" · "16:9" · "3:4", or a number (2.35). Unset: the picture's own. */
    ratio: { type: [String, Number] as PropType<ImageRatio> },
    /** cover (default) fills the frame and crops; contain shows the whole picture on Neutral/Pale bars. */
    fit,
    /** The Neutral/Pale frame and hairline behind the picture; false for a cut-out picture. */
    frame: { type: Boolean, default: true },
    /** Corner radius on the Zen scale: none · 2xs … 3xl · full (default md). */
    radius: { type: String as PropType<ZenCornerRadius>, default: "md" },
    radiusTopLeft: radiusCorner,
    radiusTopRight: radiusCorner,
    radiusBottomRight: radiusCorner,
    radiusBottomLeft: radiusCorner,
    /** Native loading: lazy (default) or eager for the first picture on screen. */
    loading,
    /** A caption under the picture; the picture becomes a figure with a figcaption. The `caption` slot takes any content. */
    caption: { type: [String, Number] },
  },
  slots: Object as SlotsType<{ caption?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const image = useImageStatus(() => props.src);
    return () => {
      const caption = slotContent(slots.caption) ?? props.caption;
      const root = imageRootModel({ ...props, status: image.status() });
      return h(caption ? "figure" : "div", { class: ["zen-image", attrs.class], ...root.attributes, style: [root.vars, attrs.style] }, [
        h("div", { class: "zen-image__frame" }, imageMedia({ src: props.src, alt: props.alt, loading: props.loading, fit: props.fit, attrs, image })),
        caption ? h(Text, { as: "figcaption", class: "zen-image__caption", textStyle: "Body/Small/Regular", tone: "light" }, () => [caption]) : null,
      ]);
    };
  },
});

/**
 * A fixed square picture for list rows, tables and pickers (React: Thumbnail), sized on the Figma Image-Size scale (the
 * same steps as Avatar). Same loading (Skeleton) and error (image icon placeholder) behaviour as Image. `class` and
 * `style` go to the root; other attributes and listeners go to the `<img>`.
 *
 *   <ListItem title="Pour-over kettle" caption="$64.00"><template #leading><Thumbnail :src="kettle" alt="" /></template></ListItem>
 */
export const Thumbnail = defineComponent({
  name: "Thumbnail",
  inheritAttrs: false,
  props: {
    /** Image URL. While it is undefined the Skeleton shows. */
    src: { type: String },
    /** Required text alternative. "" when the row already names the item next to it. */
    alt: { type: String, required: true },
    /** Image-Size token: 3xs 16 · 2xs 20 · xs 24 · sm 32 · md 40 (default) · lg 48 · xl 56 · 2xl 80 · 3xl 112. */
    size: { type: String as PropType<ThumbnailSize>, default: "md" },
    /** rounded (default: the radius steps with the size), circle, or square (no radius). */
    shape: { type: String as PropType<ThumbnailShape>, default: "rounded" },
    /** cover (default) crops to the square; contain shows the whole picture (logos, app icons). */
    fit,
    /** Native loading: lazy (default) or eager. */
    loading,
  },
  setup(props, { attrs }) {
    const image = useImageStatus(() => props.src);
    return () => {
      const thumb = thumbnailModel({ size: props.size, shape: props.shape, status: image.status() });
      return h("span", { class: ["zen-thumbnail", attrs.class], ...thumb.attributes, style: [thumb.vars, attrs.style] },
        imageMedia({ src: props.src, alt: props.alt, loading: props.loading, fit: props.fit, attrs, image }));
    };
  },
});
