import { h, type VNode, type VNodeChild } from "vue";
import { tooltipLabelClass, tooltipSurfaceAttributes, type TooltipColor, type TooltipSize } from "@zen-ds/core";

/**
 * The tooltip bubble's markup (React: TooltipSurface) with its close X passed in. The icon tooltip's layer
 * (`_shared/tooltip.ts`, used by Button and every icon-only control) draws it with no X, so an app of icon buttons does
 * not load the core icon set and the labels that only the X needs.
 */
export function tooltipBubble(attrs: Record<string, unknown>, look: { color: TooltipColor; size: TooltipSize }, label: VNodeChild, close?: VNode | null): VNode {
  return h("span", {
    ...attrs,
    class: ["zen-tooltip", attrs.class],
    ...tooltipSurfaceAttributes({ color: look.color, size: look.size, closable: Boolean(close) }),
  }, [h("span", { class: tooltipLabelClass }, [label]), close ?? null]);
}
