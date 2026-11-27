import { h, type VNode } from "vue";

const LAYERS = [0, 1, 2, 3, 4, 5];

/**
 * Figma's progressive background blur under a bar (React: _shared/progressive-blur.tsx; progressive-blur.css): the blur
 * grows linearly toward the `strong` edge, up to the owner's `--zen-progressive-blur`. Decorative; the owner's class
 * positions it.
 */
export function progressiveBlur(className: string, strong: "top" | "bottom"): VNode {
  return h("span", { class: `zen-progressive-blur ${className}`, "data-strong": strong, "aria-hidden": "true" }, LAYERS.map((layer) => h("i", { key: layer })));
}
