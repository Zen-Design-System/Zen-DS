import { computed, defineComponent, h, onMounted, ref, shallowRef, useId, watch, type PropType, type SlotsType, type VNodeChild } from "vue";
import {
  knownPictureSize, pictureSizeProbe, sameShapeSize, shapeIsLine, shapeKind, shapeMeasuredSize, shapeModel, shapeSafeId, shapeStartSize, shapeTiledPicture,
  type FrameFlip, type ImageCrop, type ImageFillMode, type LayoutConstraintX, type LayoutConstraintY, type LayoutInset, type LayoutPosition, type LayoutSticky,
  type PictureSize, type ShapeBooleanOperation, type ShapeFill, type ShapeStroke, type ShapeStrokeAlign, type ShapeType, type ZenBlendMode, type ZenCornerRadius,
  type ZenGradient,
} from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { slotContent } from "../../_shared/slots";
import { layoutSizingProps } from "../Layout/sizing-props";

export {
  shapeTypes, shapeStrokeAligns, shapeBooleanOperations, SHAPE_DEFAULT_SIZE, type ShapeType, type ShapeStrokeAlign, type ShapeBooleanOperation,
  // Figma's image fill on a shape or a frame: Fill, Fit, Crop, Tile (the frames take the same props).
  imageFillModes, coverCrop, type ImageCrop, type ImageFillMode, type ImageFillProps,
  // Figma's gradient fill (Linear, Radial, Angular, Diamond) on colour variables, for a shape or a frame.
  gradientTypes, type GradientFillProps, type GradientStop, type GradientType, type ZenGradient,
  shapeFills, shapeStrokes, shapeFillTokens, shapeStrokeTokens, shapeSupportHues, shapeCssVarOf, DEFAULT_SHAPE_FILL, DEFAULT_LINE_STROKE, type ShapeFill, type ShapeStroke,
  arcData, arcFromData, ellipseAngle, ellipsePath, ellipsePoint, ellipseScale, FULL_ARC, isFullArc, lineFromEnds, normalizeArc, polygonPoints, starPoints, STAR_RATIO,
  parseVectorPath, vectorPathData, parseViewBox, vectorBounds, fitVectorPath, type ShapeArc, type PathCommand, type ViewBox,
} from "@zen-ds/core";

/**
 * A tiled picture's own size once it has loaded (React: usePictureSize): null on the server and before the load, as
 * React's first render; the probe starts after mount.
 */
function usePictureSize(source: () => string | undefined): () => PictureSize | null {
  const loaded = ref(0);
  onMounted(() => {
    watch(source, (src, _was, onCleanup) => {
      if (src) onCleanup(pictureSizeProbe(src, () => { loaded.value += 1; }));
    }, { immediate: true });
  });
  return () => {
    void loaded.value;
    const src = source();
    return src ? knownPictureSize(src) : null;
  };
}

/**
 * Zen Shape (React: Shape): Figma's native shapes (Rectangle, Ellipse with its arc, Line, Arrow, Polygon, Star, the Pen's
 * Vector and a boolean group) for illustrations, marks and decoration drawn in Zen Studio. Colours are Zen tokens only
 * (`fill` from Color/Background, `stroke` from Color/Border); the rectangle's radius takes the Corner-Radius tokens. It
 * sizes and places like a layout primitive: `width` / `height` (px or fill) and Figma's position props. The drawing
 * follows the shape's measured size after mount (before it, its own px props or Figma's 100 × 100). A boolean group's
 * shapes are its default slot. Every attribute reaches the root.
 *
 *   <Shape type="star" :width="120" :height="120" fill="support-yellow-solid" label="Featured" />
 */
export const Shape = defineComponent({
  name: "Shape",
  inheritAttrs: false,
  props: {
    ...layoutSizingProps,
    /** Figma "Ignore auto layout": `"absolute"` pins it to its parent with the constraints. */
    position: { type: String as PropType<LayoutPosition> },
    constraintX: { type: String as PropType<LayoutConstraintX> },
    constraintY: { type: String as PropType<LayoutConstraintY> },
    /** Offsets on Spacing/Padding, or px in a free frame. */
    insetTop: { type: [String, Number] as PropType<LayoutInset> },
    insetRight: { type: [String, Number] as PropType<LayoutInset> },
    insetBottom: { type: [String, Number] as PropType<LayoutInset> },
    insetLeft: { type: [String, Number] as PropType<LayoutInset> },
    /** Figma "Fix position when scrolling": sticks to the scrolling ancestor's top or bottom edge. */
    sticky: { type: String as PropType<LayoutSticky> },
    /** Rectangle corner radius on the Corner-Radius tokens; the four corners override it one by one. */
    radius: { type: String as PropType<ZenCornerRadius> },
    radiusTopLeft: { type: String as PropType<ZenCornerRadius> },
    radiusTopRight: { type: String as PropType<ZenCornerRadius> },
    radiusBottomRight: { type: String as PropType<ZenCornerRadius> },
    radiusBottomLeft: { type: String as PropType<ZenCornerRadius> },
    /** Figma corner smoothing in % (a squircle). */
    cornerSmoothing: { type: Number },
    /** An image fill: the picture's URL, with its scale mode, crop and tile scale. */
    image: { type: String },
    imageFit: { type: String as PropType<ImageFillMode> },
    imageCrop: { type: Object as PropType<ImageCrop> },
    imageScale: { type: Number },
    /** A gradient fill whose stops are colour variables. */
    gradient: { type: Object as PropType<ZenGradient> },
    /** The shape, as Figma's shape tools draw it: rectangle, ellipse, line, arrow, polygon, star, vector or boolean. */
    type: { type: String as PropType<ShapeType>, default: "rectangle" },
    /** A boolean group's operation: `union` (default), `subtract`, `intersect` or `exclude`. */
    operation: { type: String as PropType<ShapeBooleanOperation> },
    /** A vector's path: absolute M / L / C / Q / Z commands only, in the coordinates of `viewBox`. */
    d: { type: String },
    /** The box a vector's `d` is written in ("minX minY width height"). Default: the path's own bounds. */
    viewBox: { type: String },
    /** How a vector's overlapping sub-paths fill: `nonzero` (default) or `evenodd` (holes). */
    fillRule: { type: String as PropType<"nonzero" | "evenodd"> },
    /** Fill: a Color/Background token by its path ("accent-solid", "support-blue-soft"), or "none". */
    fill: { type: String as PropType<ShapeFill> },
    /** Stroke: a Color/Border token by its path ("neutral-solid"), or "none". */
    stroke: { type: String as PropType<ShapeStroke> },
    /** Stroke weight in px. */
    strokeWeight: { type: Number, default: 1 },
    /** Where the stroke sits on the edge: `inside`, `center` or `outside`. */
    strokeAlign: { type: String as PropType<ShapeStrokeAlign> },
    /** Ellipse arc Start in degrees, clockwise from 3 o'clock. */
    arcStart: { type: Number },
    /** Ellipse arc Sweep in percent of a full turn. */
    arcSweep: { type: Number },
    /** Ellipse arc Ratio in percent: the hole of a ring or donut. */
    arcRatio: { type: Number },
    /** Polygon corners or star tips (3 … 60). */
    pointCount: { type: Number },
    /** Star inner radius in percent of the outer one. */
    starRatio: { type: Number },
    /** Rotation in degrees, counter-clockwise positive, as Figma's. */
    rotation: { type: Number },
    /** Figma's Flip horizontal or vertical: the shape mirrored on that axis about its centre. */
    flip: { type: String as PropType<FrameFlip> },
    /** Layer opacity in percent (0 … 100). */
    opacity: { type: Number },
    /** Figma's layer blend, as CSS's `mix-blend-mode` of the same name. */
    blendMode: { type: String as PropType<ZenBlendMode> },
    /** Accessible name for a shape that means something; without it the shape is decorative and hidden. */
    label: { type: String },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const element = shallowRef<HTMLElement | null>(null);
    const line = computed(() => shapeIsLine(shapeKind(props.type)));
    const id = shapeSafeId(useId());
    // The drawn size: its own px props until it has been measured (a Fill axis), then what it measures (React: useShapeSize).
    const size = shallowRef(shapeStartSize(props.width, props.height, line.value));
    onMounted(() => {
      watch(line, (isLine, _was, onCleanup) => {
        const node = element.value;
        if (!node) return;
        const read = () => {
          const next = shapeMeasuredSize(node, isLine);
          if (!sameShapeSize(size.value, next)) size.value = next;
        };
        read();
        if (typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(read);
        observer.observe(node);
        onCleanup(() => observer.disconnect());
      }, { immediate: true, flush: "post" });
    });
    // An image fill in Tile reads the picture's own size once it has loaded (_shared/image-fill.ts).
    const picture = usePictureSize(() => shapeTiledPicture(shapeKind(props.type), props));

    return () => {
      const shape = shapeModel(props, { size: size.value, picture: picture(), id });
      const art = shape.drawing;
      let drawing: VNodeChild = null;
      if (art?.kind === "line") {
        drawing = h("svg", { class: "zen-shape__drawing", "data-line": "true", viewBox: art.viewBox, width: art.width, height: art.height, style: { top: art.top }, focusable: "false", "aria-hidden": "true" }, [
          art.path ? h("path", { d: art.path.d, fill: "none", stroke: "var(--zen-shape-stroke)", "stroke-width": art.path.strokeWidth, "stroke-linejoin": "miter" }) : null,
        ]);
      } else if (art) {
        const { cut, pattern, gradient } = art;
        const stops = gradient ? gradient.stops.map((stop) => h("stop", { offset: `${stop.at}%`, style: { stopColor: stop.paint } })) : [];
        drawing = h("svg", { class: "zen-shape__drawing", viewBox: art.viewBox, width: art.width, height: art.height, focusable: "false", "aria-hidden": "true" }, [
          cut ? h("defs", [
            cut.kind === "clip"
              ? h("clipPath", { id: cut.id }, [h("path", { d: art.d, "clip-rule": art.rule })])
              : h("mask", { id: cut.id, maskUnits: "userSpaceOnUse", x: cut.x, y: cut.y, width: cut.width, height: cut.height }, [
                  h("rect", { x: cut.x, y: cut.y, width: cut.width, height: cut.height, fill: "white" }),
                  h("path", { d: art.d, fill: "black", "fill-rule": art.rule }),
                ]),
          ]) : null,
          pattern ? h("defs", [
            h("pattern", { id: pattern.id, patternUnits: "userSpaceOnUse", x: 0, y: 0, width: pattern.tile.width, height: pattern.tile.height }, [
              h("image", { href: pattern.href, ...pattern.picture }),
            ]),
          ]) : null,
          gradient ? h("defs", [
            gradient.kind === "linear"
              ? h("linearGradient", { id: gradient.id, x1: gradient.x1, y1: gradient.y1, x2: gradient.x2, y2: gradient.y2 }, stops)
              : h("radialGradient", { id: gradient.id, cx: 0.5, cy: 0.5, r: 0.5 }, stops),
          ]) : null,
          art.fill ? h("path", { d: art.d, fill: "var(--zen-shape-fill)", "fill-rule": art.rule }) : null,
          art.gradientFill ? h("path", { d: art.d, fill: art.gradientFill, "fill-rule": art.rule }) : null,
          art.patternFill ? h("path", { d: art.d, fill: art.patternFill, "fill-rule": art.rule }) : null,
          art.stroke ? h("path", {
            d: art.d,
            fill: "none",
            stroke: "var(--zen-shape-stroke)",
            "stroke-width": art.stroke.width,
            "stroke-linejoin": "miter",
            "clip-path": art.stroke.clipPath,
            mask: art.stroke.mask,
          }) : null,
        ]);
      }
      const operands = shape.boolean ? slotContent(slots.default) : undefined;
      return h("div", {
        ...restAttrs(attrs),
        ...shape.a11y,
        ref: element,
        class: ["zen-shape", attrs.class],
        ...shape.attributes,
        style: [shape.style, attrs.style],
      }, [
        drawing,
        operands ? h("div", { class: "zen-shape__operands", "data-operation": shape.operation, "aria-hidden": "true" }, [operands]) : null,
      ]);
    };
  },
});
