import { defineComponent, h, nextTick, useId, type PropType, type SlotsType, type VNodeChild } from "vue";
import { sliderLimitsClass, sliderModel, type IconName, type SliderSize, type SliderTheme } from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useControllableState } from "../../_shared/controllable";
import { iconPart } from "../../_shared/icon";

export { sliderSizes, sliderThemes, type SliderSize, type SliderTheme } from "@zen-ds/core";

/**
 * Figma Slider/Horizontal (4010:35946), React: components/Slider. A rounded Neutral/Subtle rail with a filled track that
 * ends at the thumb; a native range input on top gives keyboard (arrows, Page Up/Down, Home/End), pointer drag and the
 * screen-reader value. `v-model:value` or `:value` + `@value-change`; `aria-label` / `aria-labelledby` name the input.
 * Only `data-*` attributes reach the root, as in React.
 *
 *   <Slider v-model:value="volume" aria-label="Volume" icon="icon-volume-max-solid" :value-text="(v) => `${v}%`" />
 */
export const Slider = defineComponent({
  name: "Slider",
  inheritAttrs: false,
  props: {
    /** The value (controlled); leave it out to let the slider keep its own. */
    value: { type: Number, default: undefined },
    /** The starting value while uncontrolled. */
    defaultValue: { type: Number, default: 50 },
    min: { type: Number, default: 0 },
    max: { type: Number, default: 100 },
    step: { type: Number, default: 1 },
    /** Figma Theme: Neutral · Accent · White (White has Medium/Large only). */
    theme: { type: String as PropType<SliderTheme>, default: "neutral" },
    /** Figma Size: Small · Medium · Large. Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<SliderSize>, default: "md" },
    disabled: { type: Boolean, default: false },
    /** Figma Icon (Medium/Large): the leading icon inside the filled track by name, or false; the `icon` slot takes any content. */
    icon: { type: [String, Boolean] as PropType<IconName | false>, default: "icon-star-93-solid" },
    /** Figma Value: the min/max labels under the rail. */
    showLimits: { type: Boolean, default: false },
    /** Screen-reader text for the current value, e.g. "40%". */
    valueText: { type: Function as PropType<(value: number) => string> },
  },
  emits: { "update:value": (_value: number) => true, valueChange: (_value: number) => true },
  slots: Object as SlotsType<{ icon?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const state = useControllableState(() => props.value, props.defaultValue, (next) => { emit("update:value", next); emit("valueChange", next); });
    const limitsId = useId();
    const model = () => sliderModel({ value: state.current.value, min: props.min, max: props.max, size: props.size, theme: props.theme });
    const onInput = (event: Event) => {
      const input = event.target as HTMLInputElement;
      state.set(Number(input.value));
      // Controlled: the parent decides. When it keeps its value, the thumb goes back to it, as React's controlled input.
      void nextTick(() => { const shown = String(model().current); if (input.value !== shown) input.value = shown; });
    };
    return () => {
      const slider = model();
      const icon = slider.showsIcon && (slots.icon || props.icon) ? iconPart(slots.icon, props.icon || undefined) : null;
      return h("div", {
        ...dataAttrs(attrs),
        class: ["zen-slider", attrs.class],
        "data-tone": slider.theme,
        "data-size": slider.size,
        "data-disabled": props.disabled ? "true" : undefined,
        style: { "--zen-slider-ratio": slider.ratio },
      }, [
        h("div", { class: "zen-slider__control" }, [
          h("input", {
            class: "zen-slider__input",
            type: "range",
            min: props.min,
            max: props.max,
            step: props.step,
            value: slider.current,
            disabled: props.disabled,
            "aria-label": attrs["aria-label"],
            "aria-labelledby": attrs["aria-labelledby"],
            "aria-valuetext": props.valueText?.(slider.current),
            "aria-describedby": props.showLimits ? limitsId : undefined,
            onInput,
          }),
          h("span", { class: "zen-slider__rail", "aria-hidden": "true" }, [
            h("span", { class: "zen-slider__fill" }, [
              icon ? h("span", { class: "zen-slider__icon" }, [icon]) : null,
              h("span", { class: "zen-slider__thumb" }, [h("span", { class: "zen-slider__knob" })]),
            ]),
          ]),
        ]),
        props.showLimits ? h("span", { id: limitsId, class: sliderLimitsClass }, [h("span", null, String(props.min)), h("span", null, String(props.max))]) : null,
      ]);
    };
  },
});
