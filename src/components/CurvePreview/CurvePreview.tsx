import type { CSSProperties, Ref } from "react";
import { useZenLabels } from "../_shared/zen-context";
import { curvePreviewName, curvePreviewPlot, type CurvePreviewType } from "./model";
import "./curve-preview.css";
import { dataAttributes } from "../_shared/data-attributes";

// The types, the name and the paths the plot draws live in model.ts (the web core, shared with the Vue port).
export { curvePreviewTypes, type CurvePreviewType } from "./model";

export interface CurvePreviewProps {
  /**
   * The curve (Figma `Type`): `spring` (light damping, about 4% overshoot, default), `bounce` (visible overshoot),
   * `ease-out` (Motion/Ease/Emphasized) or `ease-in-out` (.65 0 .35 1).
   */
  type?: CurvePreviewType;
  /**
   * How much a spring overshoots, 0–1 (damping ratio = 1 − bounce): follow the Bounce setting the preview sits above.
   * Default: 0.3 for `spring`, 0.7 for `bounce`. Ease curves ignore it.
   */
  bounce?: number;
  /** Name for assistive technology. Default: "Motion curve: Spring" (the type, in the provider's language). */
  "aria-label"?: string;
  className?: string;
  style?: CSSProperties;
  /** The preview's root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/**
 * Figma Chart/Curve-Preview (15663:110887): how a motion curve moves a value from its start (bottom left) to its target
 * (the dashed line) over time, left to right. Place it above the motion settings it previews (Type, Duration, Bounce)
 * so a change shows at once; it is a picture of the setting, not a control. The surface is the Input field's
 * (Input/Background/Default, Input/Border/Default, Effect/Input, Corner-Radius/Input/Medium) so it sits with fields;
 * grid lines Border/Neutral/Pale (as the charts), target dashed 4 · 4 Border/Neutral/Subtle, the curve 2px
 * Content/Neutral/Strongest with round caps. For data over time use LineChart; for a progress value, Progress.
 */
export function CurvePreview({ type = "spring", bounce, "aria-label": ariaLabel, className, style, ref, ...rest }: CurvePreviewProps) {
  const t = useZenLabels();
  const plot = curvePreviewPlot(type, bounce);
  return (
    <div {...dataAttributes(rest)}
      ref={ref}
      className={["zen-curve-preview", className].filter(Boolean).join(" ")}
      data-type={type}
      role="img"
      aria-label={curvePreviewName(t, type, ariaLabel)}
      style={style}
    >
      <svg className="zen-curve-preview__plot" viewBox={plot.viewBox} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path className="zen-curve-preview__grid" d={plot.grid} />
        <path className="zen-curve-preview__target" d={plot.target} />
        <path className="zen-curve-preview__curve" d={plot.curve} />
      </svg>
    </div>
  );
}
