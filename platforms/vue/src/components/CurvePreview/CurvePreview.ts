import { defineComponent, h, type PropType } from "vue";
import { curvePreviewName, curvePreviewPlot, type CurvePreviewType } from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";

export { curvePreviewTypes, type CurvePreviewType } from "@zen-ds/core";

/**
 * Figma Chart/Curve-Preview (15663:110887), React: components/CurvePreview. A picture of a motion curve: how a value moves
 * from its start (bottom left) to its target (the dashed line) over time. Place it above the motion settings it previews,
 * so a change shows at once. `type` (spring, bounce, ease-out, ease-in-out); `bounce` (0–1) follows the Bounce setting
 * of a spring. Named "Motion curve: Spring" (in the provider's language) unless `aria-label` says otherwise; `class`,
 * `style` and `data-*` reach the root, as React's.
 */
export const CurvePreview = defineComponent({
  name: "CurvePreview",
  inheritAttrs: false,
  props: {
    /** The curve (Figma `Type`): `spring` (default), `bounce`, `ease-out` (Motion/Ease/Emphasized) or `ease-in-out`. */
    type: { type: String as PropType<CurvePreviewType>, default: "spring" },
    /** How much a spring overshoots, 0–1. Default: 0.3 for `spring`, 0.7 for `bounce`. Ease curves ignore it. */
    bounce: { type: Number },
  },
  setup(props, { attrs }) {
    const t = useZenLabels();
    return () => {
      const plot = curvePreviewPlot(props.type, props.bounce);
      return h("div", {
        ...dataAttrs(attrs),
        class: ["zen-curve-preview", attrs.class],
        "data-type": props.type,
        role: "img",
        "aria-label": curvePreviewName(t.value, props.type, attrs["aria-label"] as string | undefined),
        style: attrs.style,
      }, [
        h("svg", { class: "zen-curve-preview__plot", viewBox: plot.viewBox, preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" }, [
          h("path", { class: "zen-curve-preview__grid", d: plot.grid }),
          h("path", { class: "zen-curve-preview__target", d: plot.target }),
          h("path", { class: "zen-curve-preview__curve", d: plot.curve }),
        ]),
      ]);
    };
  },
});
