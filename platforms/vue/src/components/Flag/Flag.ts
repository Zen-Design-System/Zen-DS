import { defineComponent, h, shallowRef, watch, type PropType } from "vue";
import { flagModel, flagsLoaded, loadedFlag, loadFlags, type FlagName, type FlagSize } from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";

export { flagNames, flagSizes, type FlagName, type FlagSize } from "@zen-ds/core";

/**
 * Figma Flag (7063:63834, 🍑 Iconography), React: components/Flag. 260 round country and region flags, 24×24 in Figma. A
 * flag identifies a country next to its name (locale pickers, phone codes, addresses); it is never the only label. The
 * flag data (≈330 KB) loads once, on first use in the browser, and is shared with React's Flag; until then the same
 * circle shows in Neutral/Subtle. SVG attributes and listeners go to the `<svg>`.
 */
export const Flag = defineComponent({
  name: "Flag",
  inheritAttrs: false,
  props: {
    /** Figma Flag `Name`: the country or region, spelled as in Figma (e.g. "Vietnam", "United Kingdom"). */
    name: { type: String as PropType<FlagName>, required: true },
    /** Figma Size: Small 16 · Medium 24 (default) · Large 32. Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<FlagSize>, default: "md" },
    /** Accessible name for a flag that stands alone. Omit it when the country name sits next to the flag (decorative). */
    label: { type: String },
  },
  setup(props, { attrs }) {
    const markup = shallowRef<string | null>(loadedFlag(props.name));
    // In the browser only, as React's effect: a server render keeps the placeholder.
    watch(() => props.name, (name, _was, onCleanup) => {
      if (typeof window === "undefined") return;
      if (flagsLoaded()) { markup.value = loadedFlag(name); return; }
      let alive = true;
      void loadFlags().then((data) => { if (alive) markup.value = data[name] ?? null; });
      onCleanup(() => { alive = false; });
    }, { immediate: true });
    return () => {
      const flag = flagModel({ size: props.size, label: props.label, markup: markup.value });
      return h("svg", { ...restAttrs(attrs), class: ["zen-flag", attrs.class], style: attrs.style, ...flag.attributes, innerHTML: flag.html });
    };
  },
});
