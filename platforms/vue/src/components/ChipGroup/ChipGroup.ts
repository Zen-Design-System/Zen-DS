import { defineComponent, h, type ComponentPublicInstance, type PropType, type VNode, type VNodeChild } from "vue";
import { chipGroupKeyAction, chipGroupTabStop, type ChipLevel, type ChipSize, type IconName } from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { useControllableState } from "../../_shared/controllable";
import { resolveElement } from "../../_shared/element-ref";
import { Chip } from "../Chip/Chip";

/** One chip of a ChipGroup (React: ChipGroupOption). Text or a vnode where React takes a node. */
export interface ChipGroupOption {
  /** What `value` / `@value-change` carry for this chip. */
  value: string;
  /** The chip's text. */
  label: string | number | VNode;
  /** Icon name or vnode before the label (Chip Theme=Leading-Icon). */
  leading?: IconName | VNode;
  /** This chip cannot be picked; arrow keys skip it. */
  disabled?: boolean;
}

/**
 * Single choice among a few Normal chips (React: ChipGroup), one picked at a time, as radio buttons. APG Radio Group: the
 * group is one Tab stop (the picked chip, else the first one); ← / → / ↑ / ↓ move the choice and the focus to the next
 * enabled chip, wrapping; Space picks the focused chip. `v-model:value` (or `:value` + `@value-change`); leave `value` out
 * and it keeps its own, from `default-value`. `aria-label` (or `aria-labelledby`) names the group; attributes go to the
 * root `<div role="radiogroup">`.
 */
export const ChipGroup = defineComponent({
  name: "ChipGroup",
  inheritAttrs: false,
  props: {
    /** The chips, in order. */
    options: { type: Array as PropType<ChipGroupOption[]>, required: true },
    /** Controlled picked value (`null`: none picked yet). */
    value: { type: String as PropType<string | null>, default: undefined },
    /** Initial picked value when uncontrolled. */
    defaultValue: { type: String as PropType<string | null>, default: null },
    /** Chip size (short or long spelling). Default sm. */
    size: { type: String as PropType<ChipSize>, default: "sm" },
    /** Chip level. Default primary. */
    level: { type: String as PropType<ChipLevel>, default: "primary" },
    /** Every chip does nothing. */
    disabled: { type: Boolean, default: false },
  },
  emits: {
    /** The picked chip's value (a press, or an arrow key moving the choice). */
    valueChange: (value: string) => typeof value === "string",
    "update:value": (value: string) => typeof value === "string",
  },
  setup(props, { attrs, emit }) {
    const state = useControllableState<string | null>(() => props.value, props.defaultValue, (next) => {
      if (next === null) return;
      emit("valueChange", next);
      emit("update:value", next);
    });
    const chips = new Map<string, HTMLElement>();
    const onKeydown = (event: KeyboardEvent, current: string) => {
      const chip = event.currentTarget as HTMLElement;
      const action = chipGroupKeyAction(event.key, { options: props.options, current, disabled: props.disabled, rtl: () => getComputedStyle(chip).direction === "rtl" });
      if (!action) return;
      event.preventDefault();
      state.set(action.pick);
      if (action.focus) chips.get(action.pick)?.focus();
    };
    return () => {
      const value = state.current.value;
      const tabStop = chipGroupTabStop(props.options, value, props.disabled);
      return h("div", {
        ...restAttrs(attrs),
        style: attrs.style,
        role: "radiogroup",
        "aria-disabled": props.disabled || undefined,
        class: ["zen-chip-group", attrs.class],
      }, props.options.map((option) => {
        const checked = option.value === value;
        const parts: { default: () => VNodeChild; leading?: () => VNodeChild } = { default: () => option.label };
        if (option.leading !== undefined && typeof option.leading === "object") parts.leading = () => option.leading as VNode;
        return h(Chip, {
          key: option.value,
          ref: (instance: Element | ComponentPublicInstance | null) => {
            const node = resolveElement(instance);
            if (node) chips.set(option.value, node);
            else chips.delete(option.value);
          },
          variant: "normal",
          size: props.size,
          level: props.level,
          leading: typeof option.leading === "string" ? option.leading : undefined,
          role: "radio",
          "aria-checked": checked ? "true" : "false",
          selected: checked,
          disabled: props.disabled || option.disabled,
          tabindex: option.value === tabStop ? 0 : -1,
          onClick: () => state.set(option.value),
          onKeydown: (event: KeyboardEvent) => onKeydown(event, option.value),
        }, parts);
      }));
    };
  },
});
