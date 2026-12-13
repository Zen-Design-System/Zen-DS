import { defineComponent, h, nextTick, ref, useId, type PropType, type SlotsType, type VNodeChild } from "vue";
import { npsScaleScores, opinionScaleOptions, ratingDisplayModel, ratingSizeKey, ratingStars, typographyStyles, type OpinionEmotion, type RatingSize, type RatingTheme } from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZen, useZenLabels } from "../../_shared/context";
import { useControllableState } from "../../_shared/controllable";
import { slotContent } from "../../_shared/slots";
import { Chip } from "../Chip/Chip";
import { Icon } from "../Icon/Icon";

export { opinionEmotions, ratingSizes, ratingThemes, type OpinionEmotion, type RatingSize, type RatingTheme } from "@zen-ds/core";

/**
 * A controlled radio group whose parent kept its value: the browser has already checked the clicked radio, so put the
 * check back on the value the component shows (React restores a controlled radio the same way).
 */
function restoreChecked(event: Event, checked: (input: HTMLInputElement) => boolean) {
  const group = (event.target as HTMLElement).closest("[role=radiogroup]");
  void nextTick(() => group?.querySelectorAll<HTMLInputElement>("input[type=radio]").forEach((input) => { input.checked = checked(input); }));
}

/**
 * Figma Rating/Star (1536:26008), React: components/Rating. A star input: one radio per star (arrow keys move, Space or a
 * click sets), hover previews the value. `v-model:value` or `:value` + `@value-change`; `aria-label` names the group
 * (default: the locale's "Rating"). Only `data-*` attributes reach the root, as in React.
 *
 *   <Rating v-model:value="stars" aria-label="Rate this template" size="lg" />
 */
export const Rating = defineComponent({
  name: "Rating",
  inheritAttrs: false,
  props: {
    /** The chosen number of stars (controlled); leave it out to let the rating keep its own. */
    value: { type: Number, default: undefined },
    /** The starting value while uncontrolled. */
    defaultValue: { type: Number, default: 0 },
    /** Number of stars (Figma: 5). */
    max: { type: Number, default: 5 },
    /** Figma Size: XSmall 12 · Small 16 · Medium 20 · Large 28 · XLarge 44. Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<RatingSize>, default: "md" },
    /** Figma Theme: Default (yellow) · Neutral · Accent. */
    theme: { type: String as PropType<RatingTheme>, default: "default" },
    /** The radios' name (default: a generated one). */
    name: { type: String },
    disabled: { type: Boolean, default: false },
  },
  emits: { "update:value": (_value: number) => true, valueChange: (_value: number) => true },
  setup(props, { attrs, emit }) {
    const labels = useZenLabels();
    const state = useControllableState(() => props.value, props.defaultValue, (next) => { emit("update:value", next); emit("valueChange", next); });
    const hover = ref<number | null>(null);
    const autoName = useId();
    const choose = (event: Event, star: number) => {
      state.set(star);
      restoreChecked(event, (input) => Number(input.value) === state.current.value);
    };
    // Micro-interaction (batch D): once the value has changed, the star just picked pops (rating.css); the first value does not.
    let picked = { value: state.current.value, changed: false };
    return () => {
      const current = state.current.value;
      if (picked.value !== current) picked = { value: current, changed: true };
      return h("div", {
        ...dataAttrs(attrs),
        class: ["zen-rating", attrs.class],
        "data-size": ratingSizeKey(props.size),
        "data-tone": props.theme,
        role: "radiogroup",
        "aria-label": (attrs["aria-label"] as string | undefined) ?? labels.value.rating,
        "aria-disabled": props.disabled || undefined,
        onPointerleave: () => { hover.value = null; },
      }, ratingStars(props.max, hover.value ?? current, labels.value).map(({ star, label, filled }) =>
        h("label", { key: star, class: "zen-rating__star", "data-filled": filled ? "true" : undefined, "data-picked": picked.changed && current === star ? "true" : undefined, onPointerenter: () => { if (!props.disabled) hover.value = star; } }, [
          h("input", { type: "radio", name: props.name ?? autoName, value: star, checked: current === star, disabled: props.disabled, "aria-label": label, onChange: (event: Event) => choose(event, star) }),
          h(Icon, { name: "icon-star-01-solid", decorative: true }),
        ])));
    };
  },
});

/**
 * Figma Rating-Display (9818:5582), React: components/Rating. A read-only row of stars filled to `value` (decimals
 * allowed: 4.5 fills half of the fifth star), named "4.5 out of 5 stars" in the locale unless `label` says otherwise.
 */
export const RatingDisplay = defineComponent({
  name: "RatingDisplay",
  inheritAttrs: false,
  props: {
    /** 0 – max, decimals allowed. */
    value: { type: Number, required: true },
    max: { type: Number, default: 5 },
    /** Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<RatingSize>, default: "md" },
    theme: { type: String as PropType<RatingTheme>, default: "default" },
    /** Accessible text; defaults to the locale's "4.5 out of 5 stars". */
    label: { type: String },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    const zen = useZen();
    return () => {
      const display = ratingDisplayModel({ value: props.value, max: props.max, label: props.label, labels: labels.value, locale: zen?.locale ?? "en-US" });
      const stars = () => Array.from({ length: props.max }, (_, index) => h(Icon, { key: index, name: "icon-star-01-solid", decorative: true }));
      return h("span", {
        ...dataAttrs(attrs),
        class: ["zen-rating-display", attrs.class],
        "data-size": ratingSizeKey(props.size),
        "data-tone": props.theme,
        role: "img",
        "aria-label": display.label,
        style: { "--zen-rating-fill": display.fill },
      }, [
        h("span", { class: "zen-rating-display__base", "aria-hidden": "true" }, stars()),
        h("span", { class: "zen-rating-display__fill", "aria-hidden": "true" }, stars()),
      ]);
    };
  },
});

/**
 * Figma Rating/Opinion-Scale (1536:25762), React: components/Rating. 2, 3 or 5 emoji faces in one row, each a radio
 * named by its label (the locale's emotion words, or `labels`). `v-model:value` or `:value` + `@value-change`; `null` is a
 * controlled "nothing chosen". `aria-label` names the group (default: the locale's "How do you feel?").
 */
export const OpinionScale = defineComponent({
  name: "OpinionScale",
  inheritAttrs: false,
  props: {
    /** Figma Scale: 2 · 3 · 5 emoji options. */
    scale: { type: Number as PropType<2 | 3 | 5>, default: 5 },
    /** The chosen emotion (controlled; `null` for none); leave it out to let the scale keep its own. */
    value: { type: String as PropType<OpinionEmotion | null>, default: undefined },
    /** Override option labels (one or two short words; longer ones are clamped to two lines). */
    labels: { type: Object as PropType<Partial<Record<OpinionEmotion, VNodeChild>>> },
  },
  emits: { "update:value": (_value: OpinionEmotion) => true, valueChange: (_value: OpinionEmotion) => true },
  setup(props, { attrs, emit }) {
    const t = useZenLabels();
    const state = useControllableState<OpinionEmotion | null>(() => props.value, null, (next) => { if (next !== null) { emit("update:value", next); emit("valueChange", next); } });
    const name = useId();
    const choose = (event: Event, id: OpinionEmotion) => {
      state.set(id);
      restoreChecked(event, (input) => input.value === state.current.value);
    };
    return () => h("div", {
      ...dataAttrs(attrs),
      class: ["zen-opinion-scale", attrs.class],
      "data-scale": props.scale,
      role: "radiogroup",
      "aria-label": (attrs["aria-label"] as string | undefined) ?? t.value.howDoYouFeel,
    }, opinionScaleOptions(props.scale, state.current.value, t.value).map((option) =>
      h("label", { key: option.id, class: "zen-opinion-item", "data-selected": option.selected ? "true" : undefined }, [
        h("input", { type: "radio", name, value: option.id, checked: option.selected, onChange: (event: Event) => choose(event, option.id) }),
        h("span", { class: "zen-opinion-item__emoji", "aria-hidden": "true" }, option.emoji),
        h("span", { class: option.labelClass }, [props.labels?.[option.id] ?? option.label]),
      ])));
  },
});

/**
 * Figma Rating/NPS-Scale (1536:26034), React: NpsScale. Chip/Number-Only Small Secondary score buttons (0–10 or 0–5) in
 * one row over the two end labels (the locale's "Very disappointed" / "Very happy", or `low-label` / `high-label`, text
 * or slots). `v-model:value` or `:value` + `@value-change` (a press on the chosen score reports it again); `null` is a
 * controlled "nothing chosen". `aria-label` names the scores (default: the locale's NPS question). Only `class` and
 * `data-*` reach the root.
 */
export const NpsScale = defineComponent({
  name: "NpsScale",
  inheritAttrs: false,
  props: {
    /** Figma Scale: 0–5 or 0–10. */
    scale: { type: Number as PropType<5 | 10>, default: 10 },
    /** The chosen score (controlled; `null` for none); leave it out to let the scale keep its own. */
    value: { type: Number as PropType<number | null>, default: undefined },
    /** Figma Top / Bottom criteria: the label under the low end (the locale's by default); the `lowLabel` slot takes any content. */
    lowLabel: { type: [String, Number] as PropType<string | number | null>, default: undefined },
    /** The label under the high end; the `highLabel` slot takes any content. */
    highLabel: { type: [String, Number] as PropType<string | number | null>, default: undefined },
  },
  emits: { "update:value": (_value: number) => true, valueChange: (_value: number) => true },
  slots: Object as SlotsType<{ lowLabel?: () => VNodeChild; highLabel?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    // State only: a press on the chosen score reports it again, so the emits are called directly.
    const state = useControllableState<number | null>(() => props.value, null);
    const choose = (score: number) => {
      state.set(score);
      emit("update:value", score);
      emit("valueChange", score);
    };
    return () => {
      const t = labels.value;
      const lowLabel = slotContent(slots.lowLabel) ?? (props.lowLabel === undefined ? t.npsLow : props.lowLabel);
      const highLabel = slotContent(slots.highLabel) ?? (props.highLabel === undefined ? t.npsHigh : props.highLabel);
      return h("div", { ...dataAttrs(attrs), class: ["zen-nps-scale", attrs.class], "data-scale": props.scale, style: { "--zen-nps-count": props.scale + 1 } }, [
        h("div", { class: "zen-nps-scale__numbers", role: "group", "aria-label": (attrs["aria-label"] as string | undefined) ?? t.npsQuestion },
          npsScaleScores(props.scale, state.current.value).map(({ score, selected }) => h(Chip, {
            key: score, variant: "number-only", size: "small", level: "secondary", selected, "aria-pressed": selected ? "true" : "false", onClick: () => choose(score),
          }, () => score))),
        h("div", { class: `zen-nps-scale__labels ${typographyStyles["Caption/Regular"]}`, "aria-hidden": "true" }, [
          h("span", { class: "zen-nps-scale__label", "data-end": "low", "aria-hidden": "true" }, [lowLabel]),
          h("span", { class: "zen-nps-scale__label", "data-end": "high", "aria-hidden": "true" }, [highLabel]),
        ]),
      ]);
    };
  },
});
