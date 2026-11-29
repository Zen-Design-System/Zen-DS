import { defineComponent, h, ref, shallowRef, useId, type PropType, type SlotsType, type VNodeChild } from "vue";
import {
  SLIDER_FIELD_SCRUB_DISTANCE, sliderFieldKey, sliderFieldParse, sliderFieldPointerValue, sliderFieldScale, sliderFieldSize, sliderFieldState, sliderFieldTextClass,
  type SliderFieldSize, type SliderFieldTheme,
} from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useControllableState } from "../../_shared/controllable";
import { slotContent } from "../../_shared/slots";

export { sliderFieldSizes, sliderFieldThemes, type SliderFieldSize, type SliderFieldTheme } from "@zen-ds/core";

/**
 * Figma Slider/Field (15662:108207), React: SliderField. A number that is also a slider: the whole field is the track,
 * the Fill shows the value inside min–max, the label sits left and the number right. Drag anywhere to scrub, click
 * without dragging to type an exact number (Enter or leaving applies, Escape drops it), arrow keys step (Shift: ten
 * steps, Home / End: the limits). `label` takes text or a slot of the same name; `aria-label` names it when the label
 * is not plain text. `v-model:value` or `:value` + `@value-change`. Only `data-*` attributes reach the root, as in React.
 *
 *   <SliderField v-model:value="opacity" label="Overlay Opacity" :min="0" :max="1" :step="0.01" />
 */
export const SliderField = defineComponent({
  name: "SliderField",
  inheritAttrs: false,
  props: {
    /** What the number is (Figma `Label`), inside the field on the left: "Offset X", "Duration". The `label` slot takes any content. */
    label: { type: [String, Number] },
    /** The number (controlled); leave it out to let the field keep its own. */
    value: { type: Number, default: undefined },
    /** The first number when uncontrolled. Default: min. */
    defaultValue: { type: Number },
    min: { type: Number, default: 0 },
    max: { type: Number, default: 100 },
    /** The step of arrows and scrubbing; typed numbers round to it too. */
    step: { type: Number, default: 1 },
    /** The text of the number (Figma `Value`), e.g. `(v) => \`${v} px\``. Default: the number with the step's decimals. */
    formatValue: { type: Function as PropType<(value: number) => string> },
    /** The fill's colour: neutral or accent. */
    theme: { type: String as PropType<SliderFieldTheme>, default: "neutral" },
    /** Input sizes: md 40, sm 32. Short or Figma spelling. */
    size: { type: String as PropType<SliderFieldSize>, default: "md" },
    disabled: { type: Boolean, default: false },
  },
  emits: { "update:value": (_value: number) => true, valueChange: (_value: number) => true },
  slots: Object as SlotsType<{ label?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const scale = () => sliderFieldScale({ min: props.min, max: props.max, step: props.step, formatValue: props.formatValue });
    const state = useControllableState(
      () => (props.value === undefined ? undefined : scale().clamp(props.value)),
      scale().snap(props.defaultValue ?? props.min),
      (next) => { emit("update:value", next); emit("valueChange", next); },
    );
    const set = (next: number) => state.set(scale().snap(next));
    const id = useId();
    const slider = shallowRef<HTMLElement | null>(null);
    const input = shallowRef<HTMLInputElement | null>(null);
    let press: { x: number; moved: boolean } | null = null;
    const dragging = ref(false);
    const draft = ref<string | null>(null);

    // The fill spans the whole field (label included), so the pointer is read against the field's box.
    const fromPointer = (event: PointerEvent) => {
      const target = event.currentTarget as HTMLElement;
      const box = (target.closest(".zen-slider-field") ?? target).getBoundingClientRect();
      set(sliderFieldPointerValue(event.clientX, box, props.min, props.max));
    };
    const startTyping = () => {
      draft.value = scale().format(state.current.value);
      requestAnimationFrame(() => { input.value?.focus(); input.value?.select(); });
    };
    // Enter and Escape hand focus back to the slider (the field they were typed in goes away); a blur leaves it where
    // the person moved it (a click on another field, Tab).
    const finishTyping = (apply: boolean, refocus = true) => {
      if (draft.value === null) return;
      const number = sliderFieldParse(draft.value);
      if (apply && number !== null) set(number);
      draft.value = null;
      if (refocus) requestAnimationFrame(() => slider.value?.focus({ preventScroll: true }));
    };
    const onKeydown = (event: KeyboardEvent) => {
      if (props.disabled) return;
      const action = sliderFieldKey(event.key, event.shiftKey, { current: state.current.value, min: props.min, max: props.max, step: props.step });
      if (!action) return;
      event.preventDefault();
      if ("value" in action) set(action.value);
      else startTyping();
    };

    return () => {
      const { format, ratio } = scale();
      const current = state.current.value;
      const labelSlot = slotContent(slots.label);
      const label = labelSlot ?? props.label;
      const ariaLabel = attrs["aria-label"] as string | undefined;
      // The typed number's name: aria-label, else a plain-text label (a slot is not plain text, as a node in React).
      const name = ariaLabel ?? (labelSlot === undefined && typeof props.label === "string" ? props.label : undefined);
      const typing = draft.value !== null;
      const labelId = `${id}-label`;
      return h("div", {
        ...dataAttrs(attrs),
        class: ["zen-slider-field", attrs.class],
        "data-size": sliderFieldSize(props.size),
        "data-tone": props.theme,
        "data-state": sliderFieldState({ disabled: props.disabled, typing, dragging: dragging.value }),
        style: { "--zen-slider-field-ratio": ratio(current) },
      }, [
        h("span", { class: "zen-slider-field__fill", "aria-hidden": "true" }),
        h("span", { class: `zen-slider-field__label ${sliderFieldTextClass}`, id: labelId }, [label]),
        typing
          ? h("input", {
              ref: input,
              class: `zen-slider-field__input ${sliderFieldTextClass}`,
              type: "text",
              inputmode: "decimal",
              "aria-label": name,
              "aria-labelledby": name ? undefined : labelId,
              value: draft.value,
              spellcheck: false,
              autocomplete: "off",
              onInput: (event: Event) => { draft.value = (event.target as HTMLInputElement).value; },
              onBlur: () => finishTyping(true, false),
              onKeydown: (event: KeyboardEvent) => {
                if (event.key === "Enter") { event.preventDefault(); finishTyping(true); }
                else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); finishTyping(false); }
              },
            })
          : h("div", {
              ref: slider,
              class: "zen-slider-field__control",
              role: "slider",
              tabindex: props.disabled ? -1 : 0,
              "aria-label": ariaLabel,
              "aria-labelledby": ariaLabel ? undefined : labelId,
              "aria-valuemin": props.min,
              "aria-valuemax": props.max,
              "aria-valuenow": current,
              "aria-valuetext": format(current),
              "aria-disabled": props.disabled || undefined,
              onKeydown,
              onPointerdown: (event: PointerEvent) => {
                if (props.disabled || event.button !== 0) return;
                press = { x: event.clientX, moved: false };
                // Capture keeps the scrub going outside the field; a pointer that cannot be captured still scrubs inside it.
                try { (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); } catch { /* not capturable */ }
              },
              onPointermove: (event: PointerEvent) => {
                const pressed = press;
                if (!pressed) return;
                // A press turns into a scrub once it moves 3px: from then on the fill follows the pointer.
                if (!pressed.moved && Math.abs(event.clientX - pressed.x) < SLIDER_FIELD_SCRUB_DISTANCE) return;
                if (!pressed.moved) { pressed.moved = true; dragging.value = true; }
                fromPointer(event);
              },
              onPointerup: () => {
                const pressed = press;
                press = null;
                dragging.value = false;
                // A click without a drag types an exact number.
                if (pressed && !pressed.moved) startTyping();
              },
              onPointercancel: () => { press = null; dragging.value = false; },
            }, [h("span", { class: `zen-slider-field__value ${sliderFieldTextClass}` }, [format(current)])]),
      ]);
    };
  },
});
