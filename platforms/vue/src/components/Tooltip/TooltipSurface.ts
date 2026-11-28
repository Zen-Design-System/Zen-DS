import { defineComponent, h, type PropType, type SlotsType, type VNodeChild } from "vue";
import type { TooltipColor, TooltipSize } from "@zen-ds/core";
import "../../_shared/core-icons";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { Icon } from "../Icon/Icon";
import { tooltipBubble } from "./bubble";

/**
 * Figma Tooltip (1595:2220), React: TooltipSurface. The Color × Size bubble with the Simple-Label primitive
 * (Caption/Medium). Close (Figma Close=Yes): a dismiss X after the label, shown when `@close` is set, for a tooltip shown
 * open by default. Every attribute reaches the `<span>`; its own `data-*` win.
 *
 *   <TooltipSurface color="accent" size="sm">Duplicate layer</TooltipSurface>
 */
export const TooltipSurface = defineComponent({
  name: "TooltipSurface",
  inheritAttrs: false,
  props: {
    color: { type: String as PropType<TooltipColor>, default: "default" },
    /** Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<TooltipSize>, default: "md" },
    /**
     * Figma Close=Yes: the X after the label; `@close` sets it. A prop rather than an emit so the X appears and goes with
     * the listener, as in React.
     */
    onClose: { type: Function as PropType<() => void> },
    /** The X's accessible name. Default: the locale's "Close". */
    closeLabel: { type: String },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const labels = useZenLabels();
    return () => tooltipBubble(
      { ...restAttrs(attrs), class: attrs.class, style: attrs.style },
      { color: props.color, size: props.size },
      slots.default?.(),
      // Figma Close is a bare XSmall icon in the label's colour (no Button container), and a tooltip's own X takes no
      // second tooltip; its name is aria-label, its hit area 24px (tooltip.css).
      props.onClose
        ? h("button", { type: "button", class: "zen-tooltip__close", "aria-label": props.closeLabel ?? labels.value.close, onClick: () => props.onClose?.() }, [h(Icon, { name: "icon-x-medium-line", size: "xs", decorative: true })])
        : null,
    );
  },
});
