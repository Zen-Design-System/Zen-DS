import { useId, useRef, useState, type HTMLAttributes, type ReactNode, type Ref } from "react";
import type { FrameFlip, ZenBlendMode } from "../Layout/appearance";
import type { LayoutPositionProps } from "../Layout/position";
import "../Layout/position.css";
import { withSizingVars, type LayoutSizingProps } from "../Layout/sizing";
import "../Layout/layout.css";
import type { CornerRadiusProps, CornerSmoothingProps } from "../_shared/corners";
import type { GradientFillProps } from "../_shared/gradient";
import { useMergedRefs } from "../_shared/merge-refs";
import type { ZenCornerRadius } from "../_shared/scale";
import { useIsomorphicLayoutEffect } from "../_shared/use-isomorphic-layout-effect";
import type { ImageFillProps } from "../_shared/image-fill";
import { usePictureSize } from "../_shared/use-image-fill";
import { sameShapeSize, shapeIsLine, shapeKind, shapeMeasuredSize, shapeModel, shapeSafeId, shapeStartSize, shapeTiledPicture, type ShapeBooleanOperation, type ShapeStrokeAlign, type ShapeType } from "./model";
import type { ShapeFill, ShapeStroke } from "./paint";
import "./shape.css";

export { shapeTypes, shapeStrokeAligns, shapeBooleanOperations, SHAPE_DEFAULT_SIZE, type ShapeType, type ShapeStrokeAlign, type ShapeBooleanOperation } from "./model";

export interface ShapeProps extends Omit<HTMLAttributes<HTMLDivElement>, "children">, LayoutSizingProps, LayoutPositionProps, CornerRadiusProps, CornerSmoothingProps, ImageFillProps, GradientFillProps {
  /**
   * The shape, as Figma's shape tools draw it: `rectangle` (default; Figma RECTANGLE), `ellipse` (ELLIPSE, with an arc),
   * `line` (LINE: `width` is its length, `rotation` its angle, no height), `arrow` (a LINE with Figma's "Line arrow" end
   * cap), `polygon` (REGULAR_POLYGON, `pointCount` corners), `star` (STAR, `pointCount` tips, `starRatio`) and `vector`
   * (VECTOR: the path `d` in its `viewBox`, as the Pen draws it) and `boolean` (BOOLEAN_OPERATION: its shapes, the
   * children, combined by `operation`; Zen Studio writes the result as `d`).
   */
  type?: ShapeType;
  /** A boolean group's operation (`type="boolean"`): `union` (default), `subtract`, `intersect` or `exclude`, as Figma's. */
  operation?: ShapeBooleanOperation;
  /** A boolean group's shapes (`type="boolean"`): placed at their X / Y inside it, not drawn themselves; their combined outline is. */
  children?: ReactNode;
  /**
   * A vector's path (`type="vector"`): SVG path data in absolute M / L / C / Q / Z commands only (what Figma's vectorPaths
   * take), in the coordinates of `viewBox`. Zen Studio's Pen and Pencil write it.
   */
  d?: string;
  /** The box a vector's `d` is written in ("minX minY width height"); the path stretches from it to the shape's size, as Figma scales a vector. Default: the path's own bounds. */
  viewBox?: string;
  /** How a vector's overlapping sub-paths fill (Figma's winding rule): `nonzero` (default) or `evenodd` (holes). */
  fillRule?: "nonzero" | "evenodd";
  /**
   * Fill: a Color/Background token by its path ("neutral-subtle", "accent-solid", "surface", "support-blue-soft"; list in
   * `shapeFills`), or "none". Default: Background/Support/Neutral/Soft, Figma's light grey; a line, arrow or vector has none,
   * and a shape with an `image` or a `gradient` has none unless it is given (the colour then shows around a `fit` picture,
   * or through a gradient's transparent stops).
   */
  fill?: ShapeFill;
  /** Stroke: a Color/Border token by its path ("neutral-solid", "accent-subtle", "support-teal-solid"; `shapeStrokes`), or "none" (default; a line, arrow or vector takes Border/Neutral/Solid). */
  stroke?: ShapeStroke;
  /** Stroke weight in px (Figma strokeWeight). Default 1. */
  strokeWeight?: number;
  /** Where the stroke sits on the edge: `inside` (default, as Figma's shapes), `center` (a line's and a vector's) or `outside`. */
  strokeAlign?: ShapeStrokeAlign;
  /** Rectangle corner radius on the Corner-Radius tokens (Figma cornerRadius); `radiusTopLeft` … override single corners. */
  radius?: ZenCornerRadius;
  /** Ellipse arc Start in degrees, clockwise from 3 o'clock (Figma's Arc › Start; arcData.startingAngle). Default 0. */
  arcStart?: number;
  /** Ellipse arc Sweep in percent of a full turn (Figma's Arc › Sweep): 100 (default) the whole ellipse, 25 a quarter pie. */
  arcSweep?: number;
  /** Ellipse arc Ratio in percent (Figma's Arc › Ratio; arcData.innerRadius): the hole of a ring or donut. Default 0. */
  arcRatio?: number;
  /** Polygon corners or star tips (Figma Count, 3 … 60). Default 3 for a polygon, 5 for a star. */
  pointCount?: number;
  /** Star inner radius in percent of the outer one (Figma Ratio). Default 38.2. */
  starRatio?: number;
  /** Rotation in degrees, counter-clockwise positive, as Figma's rotation field. Turns the shape about its centre. */
  rotation?: number;
  /** Figma's Flip horizontal (⇧H) or Flip vertical (⇧V): the shape mirrored on that axis about its centre. */
  flip?: FrameFlip;
  /** Layer opacity in percent (Figma's layer opacity, 0 … 100). Default 100. */
  opacity?: number;
  /**
   * Figma's layer blend (Appearance › blend mode, the Plugin API's `blendMode`): how the shape mixes with what lies under
   * it, as CSS's `mix-blend-mode` of the same name. Default `normal`; `pass-through` is a frame's and draws as normal here.
   */
  blendMode?: ZenBlendMode;
  /** Accessible name for a shape that means something (a status mark, a chart legend dot); without it the shape is decorative and hidden from assistive tech. */
  label?: string;
  /** Ref to the shape's root element. */
  ref?: Ref<HTMLDivElement>;
}

/** The shape's drawn size: its own px props until it has been measured (a Fill axis), then what it measures. */
function useShapeSize(element: { current: HTMLDivElement | null }, width: unknown, height: unknown, line: boolean) {
  const [size, setSize] = useState(() => shapeStartSize(width, height, line));
  useIsomorphicLayoutEffect(() => {
    const node = element.current;
    if (!node) return;
    const read = () => {
      const next = shapeMeasuredSize(node, line);
      setSize((current) => (sameShapeSize(current, next) ? current : next));
    };
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, [line]);
  return size;
}

/**
 * Zen Shape: Figma's native shapes (Rectangle, Ellipse with its arc, Line, Arrow, Polygon, Star, and the Pen's Vector)
 * for illustrations, marks and decoration drawn in Zen Studio. Not a Figma library component: it maps to Figma's own
 * nodes (RECTANGLE, ELLIPSE with arcData, LINE, REGULAR_POLYGON, STAR, VECTOR) on export and import. Colours are Zen tokens only (`fill` from
 * Color/Background, `stroke` from Color/Border); the rectangle's radius takes the Corner-Radius tokens. It sizes and
 * places like a layout primitive: `width` / `height` (px or fill) and Figma's position props (in a free frame:
 * `position="absolute"` with px insets).
 */
export function Shape({
  type = "rectangle",
  operation,
  children,
  d: path,
  viewBox,
  fillRule,
  fill,
  stroke,
  strokeWeight = 1,
  strokeAlign,
  radius,
  radiusTopLeft,
  radiusTopRight,
  radiusBottomRight,
  radiusBottomLeft,
  cornerSmoothing,
  gradient,
  arcStart,
  arcSweep,
  arcRatio,
  pointCount,
  starRatio,
  rotation,
  flip,
  opacity,
  blendMode,
  label,
  image,
  imageFit,
  imageCrop,
  imageScale,
  width,
  height,
  minWidth,
  maxWidth,
  minHeight,
  maxHeight,
  alignSelf,
  position,
  constraintX,
  constraintY,
  insetTop,
  insetRight,
  insetBottom,
  insetLeft,
  sticky,
  className,
  style,
  ref,
  ...rest
}: ShapeProps) {
  const kind: ShapeType = shapeKind(type);
  const line = shapeIsLine(kind);
  const node = useRef<HTMLDivElement | null>(null);
  const merged = useMergedRefs(node, ref);
  const size = useShapeSize(node, width, height, line);
  const id = shapeSafeId(useId());
  // An image fill in Tile reads the picture's own size once it has loaded (_shared/image-fill.ts).
  const tiled = shapeTiledPicture(kind, { image, imageFit, imageCrop, imageScale });
  const picture = usePictureSize(tiled, Boolean(tiled));
  const shape = shapeModel({
    type, operation, d: path, viewBox, fillRule, fill, stroke, strokeWeight, strokeAlign, radius, radiusTopLeft, radiusTopRight, radiusBottomRight, radiusBottomLeft,
    cornerSmoothing, gradient, arcStart, arcSweep, arcRatio, pointCount, starRatio, rotation, flip, opacity, blendMode, label, image, imageFit, imageCrop, imageScale,
    width, height, minWidth, maxWidth, minHeight, maxHeight, alignSelf, position, constraintX, constraintY, insetTop, insetRight, insetBottom, insetLeft, sticky,
  }, { size, picture, id });

  const art = shape.drawing;
  let drawing = null;
  if (art?.kind === "line") {
    drawing = (
      <svg className="zen-shape__drawing" data-line="true" viewBox={art.viewBox} width={art.width} height={art.height} style={{ top: art.top }} focusable="false" aria-hidden="true">
        {art.path ? <path d={art.path.d} fill="none" stroke="var(--zen-shape-stroke)" strokeWidth={art.path.strokeWidth} strokeLinejoin="miter" /> : null}
      </svg>
    );
  } else if (art) {
    const { cut, pattern, gradient: painted } = art;
    drawing = (
      <svg className="zen-shape__drawing" viewBox={art.viewBox} width={art.width} height={art.height} focusable="false" aria-hidden="true">
        {cut ? (
          <defs>
            {cut.kind === "clip" ? (
              <clipPath id={cut.id}>
                <path d={art.d} clipRule={art.rule} />
              </clipPath>
            ) : (
              <mask id={cut.id} maskUnits="userSpaceOnUse" x={cut.x} y={cut.y} width={cut.width} height={cut.height}>
                <rect x={cut.x} y={cut.y} width={cut.width} height={cut.height} fill="white" />
                <path d={art.d} fill="black" fillRule={art.rule} />
              </mask>
            )}
          </defs>
        ) : null}
        {pattern ? (
          <defs>
            <pattern id={pattern.id} patternUnits="userSpaceOnUse" x={0} y={0} width={pattern.tile.width} height={pattern.tile.height}>
              <image href={pattern.href} {...pattern.picture} />
            </pattern>
          </defs>
        ) : null}
        {painted ? (
          <defs>
            {painted.kind === "linear" ? (
              <linearGradient id={painted.id} x1={painted.x1} y1={painted.y1} x2={painted.x2} y2={painted.y2}>
                {painted.stops.map((stop, index) => <stop key={index} offset={`${stop.at}%`} style={{ stopColor: stop.paint }} />)}
              </linearGradient>
            ) : (
              <radialGradient id={painted.id} cx={0.5} cy={0.5} r={0.5}>
                {painted.stops.map((stop, index) => <stop key={index} offset={`${stop.at}%`} style={{ stopColor: stop.paint }} />)}
              </radialGradient>
            )}
          </defs>
        ) : null}
        {art.fill ? <path d={art.d} fill="var(--zen-shape-fill)" fillRule={art.rule} /> : null}
        {art.gradientFill ? <path d={art.d} fill={art.gradientFill} fillRule={art.rule} /> : null}
        {art.patternFill ? <path d={art.d} fill={art.patternFill} fillRule={art.rule} /> : null}
        {art.stroke ? (
          <path
            d={art.d}
            fill="none"
            stroke="var(--zen-shape-stroke)"
            strokeWidth={art.stroke.width}
            strokeLinejoin="miter"
            clipPath={art.stroke.clipPath}
            mask={art.stroke.mask}
          />
        ) : null}
      </svg>
    );
  }

  return (
    <div
      {...rest}
      {...shape.a11y}
      ref={merged}
      className={["zen-shape", className].filter(Boolean).join(" ")}
      {...shape.attributes}
      style={withSizingVars(style, shape.style as Record<`--${string}`, string>)}
    >
      {drawing}
      {shape.boolean && children ? <div className="zen-shape__operands" data-operation={shape.operation} aria-hidden="true">{children}</div> : null}
    </div>
  );
}
