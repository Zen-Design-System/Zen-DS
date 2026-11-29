import type { ParitySpec } from "../../../parity";

/*
 * The Shape playground (PlatformExamples "shape") and its examples: a 120 × 120 shape of each type, the ellipse's arcs,
 * a rotated line, the Pen's wave, strokes on each side, image and gradient fills, and a boolean group.
 */
const wave = { d: "M 0 20 C 13 0 27 0 40 20 C 53 40 67 40 80 20", viewBox: "0 0 80 40" };
const linear = { type: "linear", angle: 90, stops: [{ color: "accent-solid", at: 0 }, { color: "support-blue-soft", at: 100 }] };
const radial = { type: "radial", stops: [{ color: "support-teal-solid" }, { color: "support-teal-soft" }] };
const angular = { type: "angular", angle: 45, stops: [{ color: "accent-solid", at: 0 }, { color: "support-pink-solid", at: 50 }, { color: "accent-solid", at: 100 }] };
const photo = "https://images.example.com/trip.jpg";

export default {
  Shape: {
    base: { width: 120, height: 120 },
    cases: [
      { $label: "rectangle: the default fill" },
      { fill: "accent-solid", radius: "md", $label: "rectangle: radius" },
      { radius: "lg", radiusTopLeft: "none", radiusBottomRight: "full", $label: "rectangle: single corners" },
      { radius: "xl", cornerSmoothing: 60, $label: "rectangle: corner smoothing" },
      { fill: "none", stroke: "accent-solid", strokeWeight: 2, $label: "rectangle: stroke, no fill" },
      { stroke: "neutral-solid", strokeAlign: "center", strokeWeight: 3, $label: "rectangle: centre stroke" },
      { stroke: "neutral-solid", strokeAlign: "outside", $label: "rectangle: outside stroke" },
      { stroke: "neutral-solid", strokeWeight: 0, $label: "rectangle: zero stroke weight" },
      { type: "ellipse", fill: "accent-solid", arcSweep: 75, $label: "ellipse: pie" },
      { type: "ellipse", fill: "accent-solid", arcRatio: 60, $label: "ellipse: ring" },
      { type: "ellipse", fill: "accent-solid", arcStart: 180, arcSweep: 50, arcRatio: 60, $label: "ellipse: segment" },
      { type: "ellipse", fill: "accent-solid", stroke: "neutral-solid", strokeWeight: 2, $label: "ellipse: inside stroke" },
      { type: "ellipse", fill: "accent-solid", stroke: "neutral-solid", strokeWeight: 2, strokeAlign: "outside", $label: "ellipse: outside stroke" },
      { type: "ellipse", stroke: "neutral-solid", strokeAlign: "center", $label: "ellipse: centre stroke" },
      { type: "line", width: 160, height: undefined, rotation: 20, $label: "line: rotated" },
      { type: "arrow", width: 160, height: undefined, strokeWeight: 2, stroke: "accent-solid", $label: "arrow: accent" },
      { type: "line", width: 160, stroke: "none", $label: "line: no stroke" },
      { type: "polygon", pointCount: 6, fill: "support-green-soft", $label: "polygon: six corners" },
      { type: "star", pointCount: 8, starRatio: 50, fill: "support-yellow-solid", $label: "star: eight tips" },
      { type: "star", stroke: "neutral-solid", strokeWeight: 4, strokeAlign: "outside", $label: "star: outside stroke" },
      { type: "vector", width: 160, height: 80, ...wave, strokeWeight: 3, stroke: "accent-solid", $label: "vector: the Pen's wave" },
      { type: "vector", width: 160, height: 80, d: wave.d, $label: "vector: bounds from the path" },
      { type: "vector", d: "M 0 0 L 40 0 L 40 40 L 0 40 Z M 10 10 L 30 10 L 30 30 L 10 30 Z", fillRule: "evenodd", fill: "accent-solid", $label: "vector: even-odd hole" },
      { type: "vector", d: "M 0 0 A 10 10 0 0 1 20 20", $label: "vector: an arc command draws nothing" },
      { type: "boolean", operation: "subtract", d: "M 0 0 L 120 0 L 120 120 L 0 120 Z", viewBox: "0 0 120 120", fill: "accent-solid", children: [{ $: "Shape", width: 120, height: 120 }, { $: "Shape", type: "ellipse", width: 40, height: 40, position: "absolute", insetTop: 40, insetLeft: 40 }], $label: "boolean: subtract with operands" },
      { type: "boolean", operation: "bogus", children: { $: "Shape", width: 60, height: 60 }, $label: "boolean: unknown operation is union" },
      { type: "boolean", $label: "boolean: no children" },
      { image: photo, $label: "image: fill" },
      { image: photo, imageFit: "fit", fill: "neutral-subtle", $label: "image: fit over a colour" },
      { image: photo, imageFit: "crop", imageCrop: { x: 0.1, y: 0.2, width: 0.5, height: 0.5 }, $label: "image: crop" },
      { image: photo, imageFit: "tile", imageScale: 0.5, $label: "image: tile before the picture loads" },
      { type: "star", image: photo, $label: "star: an image pattern" },
      { type: "ellipse", image: photo, imageFit: "fit", $label: "ellipse: a fitted image pattern" },
      { type: "line", image: photo, $label: "line: no image" },
      { gradient: linear, $label: "rectangle: linear gradient" },
      { gradient: angular, fill: "surface", $label: "rectangle: angular gradient over a fill" },
      { gradient: { type: "diamond", stops: linear.stops }, $label: "rectangle: diamond gradient" },
      { type: "ellipse", gradient: linear, $label: "ellipse: linear gradient" },
      { type: "polygon", gradient: radial, $label: "polygon: radial gradient" },
      { type: "star", gradient: angular, $label: "star: angular draws radial" },
      { gradient: { type: "linear", stops: [{ color: "accent-solid" }] }, $label: "gradient: one stop draws nothing" },
      { opacity: 40, blendMode: "multiply", $label: "opacity and blend" },
      { opacity: 140, blendMode: "pass-through", $label: "opacity clamps, pass-through draws normal" },
      { rotation: 45, flip: "horizontal", $label: "rotation and flip" },
      { rotation: 360, flip: "both", $label: "a full turn" },
      { label: "Seat 12A: free", fill: "support-green-solid", $label: "a meaningful mark" },
      { width: "fill", height: 40, $label: "fill width: measured later" },
      { width: undefined, height: undefined, $label: "no size: Figma's 100 × 100" },
      { type: "polygon", width: "fill", height: "hug", $label: "polygon: fill width" },
      { minWidth: 40, maxWidth: 200, minHeight: 20, maxHeight: 160, alignSelf: "center", $label: "limits" },
      { position: "absolute", constraintX: "right", constraintY: "bottom", insetRight: 16, insetBottom: "md", $label: "absolute with constraints" },
      { position: "absolute", insetTop: 8, insetLeft: 8, sticky: "top", $label: "absolute and sticky" },
      { type: "bogus", $label: "an unknown type draws a rectangle" },
      { fill: "not-a-token", stroke: "not-a-token", $label: "unknown tokens" },
      { id: "logo", class: "brand-mark", style: { margin: "4px" }, "data-testid": "mark", title: "Mark", $label: "attributes reach the root" },
    ],
  },
} satisfies ParitySpec;
