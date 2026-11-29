import { defineComponent, h, type PropType } from "vue";
import { colorSwatchRoot, type ColorSwatchSize } from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";

export { colorSwatchSizes, type ColorSwatchSize } from "@zen-ds/core";

/**
 * Figma `.Primitives/Input/Color-Swatch` (15659:110090), React: components/ColorSwatch. The colour chip of a colour value
 * (inside ColorField and ColorPicker): `color` is the fill, any CSS colour or token. `size` follows the leading icon of the
 * field it sits in (sm 16, md 20, lg 24; short or Figma spelling). `aria-label` names it (`role="img"`); without one it
 * is decorative. Every attribute reaches the `<span>`; the swatch's own role, name and colour win, as React's.
 */
export const ColorSwatch = defineComponent({
  name: "ColorSwatch",
  inheritAttrs: false,
  props: {
    /** The colour it shows: any CSS colour, usually the value of a colour field (`"#1F6FEB"`) or a token (`var(--zen-…)`). */
    color: { type: String, required: true },
    /** sm 16 (Small fields), md 20 (Medium and Large fields, default), lg 24 (XLarge fields). Short or Figma spelling. */
    size: { type: String as PropType<ColorSwatchSize>, default: "md" },
  },
  setup(props, { attrs }) {
    return () => {
      const swatch = colorSwatchRoot({ color: props.color, size: props.size, ariaLabel: attrs["aria-label"] as string | undefined });
      return h("span", {
        ...restAttrs(attrs),
        class: ["zen-swatch", attrs.class],
        "data-size": swatch.size,
        role: swatch.role,
        "aria-label": swatch["aria-label"],
        "aria-hidden": swatch["aria-hidden"],
        style: [attrs.style as never, swatch.colorStyle],
      });
    };
  },
});
