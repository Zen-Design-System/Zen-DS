import { frameFlips, zenBlendModes } from "../Layout/appearance";
import { layoutPosition, type LayoutPositionProps } from "../Layout/position";
import { layoutSizing, type LayoutSizingProps } from "../Layout/sizing";
import { cornerRadiusValue, cornerSmoothingStyle, type CornerRadiusProps, type CornerSmoothingProps } from "../_shared/corners";
import { gradientLayers, gradientStyle, svgGradient, type GradientFillProps } from "../_shared/gradient";
import { imageFillMode, imageFillStyle, imagePattern, shownPicture, type ImageFillMode, type ImageFillProps, type PictureSize } from "../_shared/image-fill";
import type { ZenCornerRadius } from "../_shared/scale";
import { arrowHeadPath, ellipsePath, fitVectorPath, isFullArc, normalizeArc, parseVectorPath, parseViewBox, pointsPath, polygonPoints, POLYGON_POINTS, starPoints, STAR_POINTS, STAR_RATIO, vectorBounds } from "./geometry";
import { DEFAULT_LINE_STROKE, DEFAULT_SHAPE_FILL, fillPaint, strokePaint } from "./paint";

/*
 * Shape's framework-free part (the web core, src/core): Figma's shape types, what the root says for a set of props
 * (attributes, custom properties, transforms) and what its SVG draws (the path, the stroke's side, the image pattern,
 * the gradient). The geometry is geometry.ts, the paints paint.ts. React's Shape and the Vue port both draw from it
 * (tools/code-languages/vue-parity.mjs); each measures its own box.
 */

/** Figma's shape tools: Rectangle (R), Ellipse (O), Line (L), Arrow (⇧L), Polygon, Star, and the Pen's Vector (P). */
export const shapeTypes = ["rectangle", "ellipse", "line", "arrow", "polygon", "star", "vector", "boolean"] as const;
export type ShapeType = (typeof shapeTypes)[number];
/** Figma strokeAlign INSIDE | CENTER | OUTSIDE. */
export const shapeStrokeAligns = ["inside", "center", "outside"] as const;
export type ShapeStrokeAlign = (typeof shapeStrokeAligns)[number];

/** Figma's boolean groups: Union, Subtract (the first shape minus the others), Intersect, Exclude. */
export const shapeBooleanOperations = ["union", "subtract", "intersect", "exclude"] as const;
export type ShapeBooleanOperation = (typeof shapeBooleanOperations)[number];

/** Figma's default size for a shape placed with a click (100 × 100). */
export const SHAPE_DEFAULT_SIZE = 100;

/** The props a Shape draws from (React's ShapeProps without the HTML attributes, children and ref). */
export interface ShapeModelProps extends LayoutSizingProps, LayoutPositionProps, CornerRadiusProps, CornerSmoothingProps, ImageFillProps, GradientFillProps {
  type?: string;
  operation?: string;
  d?: string;
  viewBox?: string;
  fillRule?: "nonzero" | "evenodd";
  fill?: string;
  stroke?: string;
  strokeWeight?: number;
  strokeAlign?: string;
  radius?: ZenCornerRadius;
  arcStart?: number;
  arcSweep?: number;
  arcRatio?: number;
  pointCount?: number;
  starRatio?: number;
  rotation?: number;
  flip?: string;
  opacity?: number;
  blendMode?: string;
  label?: string;
}

/** A shape's drawn size in px. */
export type ShapeSize = { width: number; height: number };

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** The drawn type: an unknown one draws a rectangle. */
export const shapeKind = (type: unknown): ShapeType => ((shapeTypes as readonly unknown[]).includes(type) ? (type as ShapeType) : "rectangle");
/** A line or an arrow: a width and an angle, no height. */
export const shapeIsLine = (kind: ShapeType) => kind === "line" || kind === "arrow";
/** A url(#id)-safe id from a framework's generated id. */
export const shapeSafeId = (id: string) => `zen-shape-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;

/** The image fill a shape takes (Figma's Image paint over the fill colour): a line has none. */
export const shapeImageFill = (kind: ShapeType, { image, imageFit, imageCrop, imageScale }: ImageFillProps): ImageFillProps =>
  shapeIsLine(kind) ? {} : { image, imageFit, imageCrop, imageScale };

/** The picture whose own size the shape needs (an image fill in Tile), else undefined. */
export function shapeTiledPicture(kind: ShapeType, props: ImageFillProps): string | undefined {
  const fill = shapeImageFill(kind, props);
  const shown = shownPicture(fill.image);
  return shown && imageFillMode(fill.imageFit) === "tile" ? shown : undefined;
}

/** The size drawn before the shape is measured: its own px props, else Figma's 100 (a line has no height). */
export const shapeStartSize = (width: unknown, height: unknown, line: boolean): ShapeSize =>
  ({ width: finite(width) ? width : SHAPE_DEFAULT_SIZE, height: line ? 0 : finite(height) ? height : SHAPE_DEFAULT_SIZE });

/** What the shape measures (a Fill axis grows with its parent). */
export const shapeMeasuredSize = (node: { offsetWidth: number; offsetHeight: number }, line: boolean): ShapeSize =>
  ({ width: node.offsetWidth, height: line ? 0 : node.offsetHeight });

/** True when two sizes draw the same (half a pixel apart at most). */
export const sameShapeSize = (a: ShapeSize, b: ShapeSize) => Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5;

type Paint = { paint: string; at: number };

/** What a line or an arrow draws: a horizontal segment through the box's middle, padded for the stroke and the head. */
export interface ShapeLineDrawing {
  kind: "line";
  viewBox: string;
  width: number;
  height: number;
  /** The SVG's `top` (it sits on the box's middle line). */
  top: string;
  /** The segment (with the arrow's head), or null without a stroke. */
  path: { d: string; strokeWidth: number } | null;
}

/** What an ellipse, polygon, star, vector or boolean group draws in its box. */
export interface ShapeSvgDrawing {
  kind: "svg";
  viewBox: string;
  width: number;
  height: number;
  /** The outline ("" when a vector's path cannot be read). */
  d: string;
  /** The fill rule of every path (an open arc and an even-odd vector make holes). */
  rule: "evenodd" | "nonzero";
  /** Inside and outside strokes: the clip (inside) or mask (outside) that cuts a stroke twice as wide. */
  cut: { kind: "clip"; id: string } | { kind: "mask"; id: string; x: number; y: number; width: number; height: number } | null;
  /** An image fill as a pattern the path fills. */
  pattern: { id: string; href: string; tile: ShapeSize; picture: { x: number; y: number; width: number; height: number; preserveAspectRatio: string } } | null;
  /** A gradient fill: linear along its angle, else radial (SVG has no angular or diamond paint). */
  gradient: ({ id: string } & ({ kind: "linear"; x1: number; y1: number; x2: number; y2: number; stops: Paint[] } | { kind: "radial"; stops: Paint[] })) | null;
  /** The paths over each other: the fill colour, the gradient, the picture, the stroke (each only when it paints). */
  fill: boolean;
  gradientFill: string | null;
  patternFill: string | null;
  stroke: { width: number; clipPath?: string; mask?: string } | null;
}

export interface ShapeModel {
  kind: ShapeType;
  /** A boolean group: its children are its operands. */
  boolean: boolean;
  /** A labelled shape is an image to assistive tech; an unlabelled one is decoration. */
  a11y: { role: "img"; "aria-label": string } | { "aria-hidden": true };
  /** The root's own attributes, after the caller's. */
  attributes: Record<string, string | undefined>;
  /** The root's custom properties and layer style (none undefined), under the caller's style. */
  style: Record<string, string | number>;
  drawing: ShapeLineDrawing | ShapeSvgDrawing | null;
  /** The operands wrapper's `data-operation` (union for an unknown one). */
  operation: ShapeBooleanOperation;
}

/**
 * What a Shape renders for a set of props, its drawn `size` (shapeStartSize, then what it measures), the tiled
 * picture's own size (`picture`, null until it has loaded) and its safe `id` (shapeSafeId).
 */
export function shapeModel(props: ShapeModelProps, { size, picture: pictureSize, id }: { size: ShapeSize; picture: PictureSize | null; id: string }): ShapeModel {
  const {
    type, operation, d: path, viewBox, fillRule, fill, stroke, strokeWeight = 1, strokeAlign, radius, radiusTopLeft, radiusTopRight, radiusBottomRight, radiusBottomLeft,
    cornerSmoothing, gradient, arcStart, arcSweep, arcRatio, pointCount, starRatio, rotation, flip, opacity, blendMode, label, image, imageFit, imageCrop, imageScale,
    width, height, minWidth, maxWidth, minHeight, maxHeight, alignSelf, position, constraintX, constraintY, insetTop, insetRight, insetBottom, insetLeft, sticky,
  } = props;
  const kind = shapeKind(type);
  const line = shapeIsLine(kind);
  const sizing = layoutSizing({ width, height: line ? undefined : height, minWidth, maxWidth, minHeight, maxHeight, alignSelf });
  const placed = layoutPosition({ position, constraintX, constraintY, insetTop, insetRight, insetBottom, insetLeft, sticky });
  // A boolean group draws its result as a vector does: its path in its viewBox (Zen Studio computes it from its shapes).
  const vector = kind === "vector" || kind === "boolean";
  const boolean = kind === "boolean";
  // An image fill (Figma's Image paint) over the fill colour; a line has none.
  const imageFill = imageFillStyle(shapeImageFill(kind, { image, imageFit, imageCrop, imageScale }), pictureSize);
  const pictureMode = (imageFill.attributes["data-image"] as ImageFillMode | undefined) ?? null;
  // A gradient fill (gradient.ts) over the fill colour, under the picture; a line has none.
  const graded = !line && Boolean(gradientLayers(gradient));
  // Figma's Pen draws a stroke and no fill, centred on the path (as a line). A picture or a gradient: no colour unless given.
  const fillColor = fillPaint(fill ?? (line || (vector && !boolean) || pictureMode || graded ? "none" : DEFAULT_SHAPE_FILL));
  const strokeColor = strokePaint(stroke ?? (line || (vector && !boolean) ? DEFAULT_LINE_STROKE : "none"));
  const weight = finite(strokeWeight) ? Math.max(0, strokeWeight) : 1;
  const align: ShapeStrokeAlign = line ? "center" : strokeAlign && (shapeStrokeAligns as readonly string[]).includes(strokeAlign) ? (strokeAlign as ShapeStrokeAlign) : vector && !boolean ? "center" : "inside";
  const rectangle = kind === "rectangle";
  const smoothing = cornerSmoothingStyle(cornerSmoothing);
  const graduated = gradientStyle(gradient);
  const vars: Record<string, string | number | undefined> = {
    ...sizing.vars,
    ...placed.vars,
    "--zen-shape-fill": fillColor,
    "--zen-shape-stroke": strokeColor,
    "--zen-shape-stroke-weight": strokeColor && weight ? `${weight}px` : undefined,
    "--zen-shape-radius": rectangle ? cornerRadiusValue(radius, { radiusTopLeft, radiusTopRight, radiusBottomRight, radiusBottomLeft }) : undefined,
    "--zen-shape-default-width": finite(width) ? undefined : `${SHAPE_DEFAULT_SIZE}px`,
    opacity: finite(opacity) ? Math.min(100, Math.max(0, opacity)) / 100 : undefined,
    mixBlendMode: blendMode && blendMode !== "normal" && blendMode !== "pass-through" && (zenBlendModes as readonly string[]).includes(blendMode) ? blendMode : undefined,
    // CSS's individual transforms (as Box, Stack and Grid turn and flip): CSS turns clockwise, Figma counter-clockwise.
    rotate: finite(rotation) && rotation % 360 !== 0 ? `${-rotation}deg` : undefined,
    scale: flip === "horizontal" ? "-1 1" : flip === "vertical" ? "1 -1" : flip === "both" ? "-1 -1" : undefined,
    ...(rectangle ? imageFill.vars : {}),
    ...(rectangle ? smoothing.vars : {}),
    // A gradient fill (gradient.ts): the rectangle's own background layers; an SVG shape paints it below.
    ...(rectangle ? graduated.vars : {}),
  };
  const style = Object.fromEntries(Object.entries(vars).filter(([, value]) => value !== undefined)) as Record<string, string | number>;
  const a11y: ShapeModel["a11y"] = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  const attributes: Record<string, string | undefined> = {
    "data-type": kind,
    ...(rectangle ? smoothing.attributes : {}),
    ...(rectangle ? graduated.attributes : {}),
    "data-flip": flip && (frameFlips as readonly string[]).includes(flip) ? flip : undefined,
    "data-stroke-align": strokeColor && weight ? align : undefined,
    ...(rectangle ? imageFill.attributes : {}),
    ...sizing.attributes,
    ...placed.attributes,
  };

  let drawing: ShapeModel["drawing"] = null;
  if (!rectangle) {
    const w = Math.max(0, size.width);
    const h = Math.max(0, size.height);
    const arc = normalizeArc({ start: arcStart, sweep: arcSweep, ratio: arcRatio });
    let d = "";
    if (kind === "ellipse") d = ellipsePath(w, h, arc);
    else if (kind === "polygon") d = pointsPath(polygonPoints(w, h, pointCount ?? POLYGON_POINTS));
    else if (kind === "star") d = pointsPath(starPoints(w, h, pointCount ?? STAR_POINTS, starRatio ?? STAR_RATIO));
    else if (vector) {
      const commands = parseVectorPath(path);
      const box = commands ? parseViewBox(viewBox) ?? vectorBounds(commands) : null;
      d = commands && box ? fitVectorPath(commands, box, w, h) : "";
    }
    const stroked = Boolean(strokeColor && weight);
    if (line) {
      const pad = Math.max(weight, kind === "arrow" ? Math.max(6, weight * 4) * 0.75 + weight : weight) + 1;
      drawing = {
        kind: "line",
        viewBox: `0 ${-pad} ${w} ${pad * 2}`,
        width: w,
        height: pad * 2,
        top: `${-pad}px`,
        path: stroked ? { d: `M 0 0 L ${w} 0${kind === "arrow" ? ` ${arrowHeadPath({ x: w, y: 0 }, weight)}` : ""}`, strokeWidth: weight } : null,
      };
    } else {
      // The picture as a pattern the path fills (Fill, Fit, Crop, Tile: _shared/image-fill.ts).
      const pattern = pictureMode && image ? imagePattern({ imageFit, imageCrop, imageScale }, w, h, pictureSize) : null;
      // A gradient fill: an SVG gradient in the shape's box (linear, else radial: SVG has no angular or diamond paint).
      const painted = svgGradient(gradient);
      // Inside and outside strokes: a stroke twice as wide, cut to the shape (inside) or to what lies outside it.
      const doubled = align === "center" ? weight : weight * 2;
      const rule = (kind === "ellipse" && !isFullArc(arc)) || (vector && fillRule === "evenodd") ? "evenodd" : "nonzero";
      const cutId = `${id}-cut`;
      drawing = {
        kind: "svg",
        viewBox: `0 0 ${w || 1} ${h || 1}`,
        width: w,
        height: h,
        d,
        rule,
        cut: stroked && align !== "center"
          ? align === "inside" ? { kind: "clip", id: cutId } : { kind: "mask", id: cutId, x: -doubled, y: -doubled, width: w + doubled * 2, height: h + doubled * 2 }
          : null,
        pattern: pattern ? { id: `${id}-image`, href: image as string, ...pattern } : null,
        gradient: painted ? { id: `${id}-gradient`, ...painted } : null,
        fill: Boolean(d && fillColor),
        gradientFill: d && painted ? `url(#${id}-gradient)` : null,
        patternFill: d && pattern ? `url(#${id}-image)` : null,
        stroke: d && stroked ? { width: doubled, clipPath: align === "inside" ? `url(#${cutId})` : undefined, mask: align === "outside" ? `url(#${cutId})` : undefined } : null,
      };
    }
  }
  return {
    kind,
    boolean,
    a11y,
    attributes,
    style,
    drawing,
    operation: operation && (shapeBooleanOperations as readonly string[]).includes(operation) ? (operation as ShapeBooleanOperation) : "union",
  };
}
