import type { ZenLabels } from "../_shared/labels";
import { curveProgress, type CurveType } from "./curve";

/*
 * CurvePreview's framework-free part (the web core, src/core): its types, its name, and the paths its SVG draws for a
 * curve (the curve maths is curve.ts). React's CurvePreview and the Vue port both draw from it
 * (tools/code-languages/vue-parity.mjs).
 */

export { bezierCurves, bezierProgress, curveProgress, springCurves, springProgress, type CurveType } from "./curve";

export const curvePreviewTypes = ["spring", "bounce", "ease-out", "ease-in-out"] as const;
export type CurvePreviewType = CurveType;

// Figma's frame: 320 × 176, the value starts 28 from the bottom and reaches the target 52 from the top, so an
// overshoot has room above it. The SVG stretches to the width; strokes keep their width.
const WIDTH = 320;
const HEIGHT = 176;
const START = 148;
const TARGET = 52;

/** The name for assistive technology: `aria-label`, else "Motion curve: Spring" (the type, in the labels' language). */
export function curvePreviewName(labels: ZenLabels, type: CurvePreviewType, ariaLabel?: string): string {
  const names: Record<CurvePreviewType, string> = { spring: labels.curveSpring, bounce: labels.curveBounce, "ease-out": labels.curveEaseOut, "ease-in-out": labels.curveEaseInOut };
  return ariaLabel ?? labels.motionCurve(names[type] ?? type);
}

/** The plot's viewBox and its three paths: the grid, the dashed target line and the curve itself. */
export function curvePreviewPlot(type: CurvePreviewType, bounce?: number): { viewBox: string; grid: string; target: string; curve: string } {
  const progress = curveProgress(type, bounce);
  const curve = progress.map((value, index) => `${index ? "L" : "M"}${((index / (progress.length - 1)) * WIDTH).toFixed(2)} ${(START - value * (START - TARGET)).toFixed(2)}`).join(" ");
  // Four columns and four rows; the frame's own border closes the last ones.
  const grid = [1, 2, 3].map((step) => `M${(step * WIDTH) / 4} 0V${HEIGHT}M0 ${(step * HEIGHT) / 4}H${WIDTH}`).join("");
  return { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, grid, target: `M0 ${TARGET}H${WIDTH}`, curve };
}
