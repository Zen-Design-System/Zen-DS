import { defineComponent, h, shallowRef, watchPostEffect, type PropType, type SlotsType, type VNodeChild } from "vue";
import { checkboxCaptionClass, checkboxInputName, checkboxLabel, checkboxLabelClass, checkboxMarkIcon, checkboxMarkModel, checkboxModel, type CheckboxSide, type CheckboxState } from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useControllableState } from "../../_shared/controllable";
import { slotContent, slotText } from "../../_shared/slots";
import { Icon } from "../Icon/Icon";

export { checkboxStates, type CheckboxSide, type CheckboxState } from "@zen-ds/core";

/** Figma Checkbox/Mark: the 16px box with the check, or the minus while indeterminate. */
const markBox = (checked: boolean, indeterminate: boolean) => {
  const icon = checkboxMarkIcon(checked, indeterminate);
  return h("span", { class: "zen-checkbox__box" }, [icon ? h(Icon, { name: icon, size: "xs", decorative: true }) : null]);
};

/**
 * Figma Checkbox/Text (309:46871), React: Checkbox. The mark beside a label (Body/Base, Bold with `bold`) and an optional
 * caption (Caption/Regular), the mark on `check-side`. `checked` (v-model:checked) or `default-checked`; emits
 * `checkedChange` and `update:checked`. `indeterminate` shows the minus and is exposed as aria-checked="mixed" through
 * the input's property. `label` and `caption` take text or a slot of the same name; `aria-label` names a mark-only
 * checkbox (no placeholder text then). As in React, only `class` and `data-*` attributes reach the root; `name`,
 * `value` and `disabled` are props that go to the native input.
 */
export const Checkbox = defineComponent({
  name: "Checkbox",
  inheritAttrs: false,
  props: {
    /** Controlled; leave it out for an uncontrolled checkbox. */
    checked: { type: Boolean, default: undefined },
    /** Initial state when uncontrolled. */
    defaultChecked: { type: Boolean, default: false },
    /** "Some selected": the minus mark whatever `checked` is. */
    indeterminate: { type: Boolean, default: false },
    label: { type: [String, Number] },
    /** Short help under the label (Caption/Regular, Content/Neutral/Light). */
    caption: { type: [String, Number] },
    bold: { type: Boolean, default: false },
    checkSide: { type: String as PropType<CheckboxSide>, default: "left" },
    state: { type: String as PropType<CheckboxState>, default: "default" },
    disabled: { type: Boolean, default: false },
    name: { type: String },
    value: { type: String },
  },
  emits: {
    checkedChange: (checked: boolean) => typeof checked === "boolean",
    "update:checked": (checked: boolean) => typeof checked === "boolean",
  },
  slots: Object as SlotsType<{ label?: () => VNodeChild; caption?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const input = shallowRef<HTMLInputElement | null>(null);
    const checked = useControllableState(() => props.checked, props.defaultChecked, (next) => {
      emit("checkedChange", next);
      emit("update:checked", next);
    });
    // Indeterminate has no HTML attribute: the input's property, set after each render (React: an effect).
    watchPostEffect(() => {
      if (input.value) input.value.indeterminate = props.indeterminate;
    });
    const onChange = (event: Event) => {
      const target = event.target as HTMLInputElement;
      const next = target.checked;
      // Controlled, as React's: the input keeps `checked` until the parent takes the new value (the next render sets it).
      if (checked.controlled()) target.checked = checked.current.value;
      checked.set(next);
    };
    return () => {
      const ariaLabel = attrs["aria-label"] as string | undefined;
      const labelSlot = slotContent(slots.label);
      const label = checkboxLabel<VNodeChild>(labelSlot ?? props.label, ariaLabel);
      // React draws the caption when it is truthy.
      const caption = slotContent(slots.caption) ?? (props.caption || undefined);
      const isChecked = checked.current.value;
      const checkbox = checkboxModel({ checked: isChecked, indeterminate: props.indeterminate, state: props.state, disabled: props.disabled, side: props.checkSide });
      const mark = () => h("span", { class: "zen-checkbox__mark", "aria-hidden": "true" }, [markBox(isChecked, props.indeterminate)]);
      return h("label", { ...dataAttrs(attrs), class: ["zen-checkbox", attrs.class], ...checkbox.attributes }, [
        h("span", { class: "zen-checkbox__row" }, [
          props.checkSide === "left" ? mark() : null,
          label !== undefined || caption !== undefined
            ? h("span", { class: "zen-checkbox__content" }, [
              label !== undefined ? h("span", { class: checkboxLabelClass(props.bold) }, [label]) : null,
              caption !== undefined ? h("span", { class: checkboxCaptionClass }, [caption]) : null,
            ])
            : null,
          props.checkSide === "right" ? mark() : null,
        ]),
        h("input", {
          ref: input,
          type: "checkbox",
          name: props.name,
          value: props.value,
          checked: isChecked,
          disabled: checkbox.disabled,
          onChange,
          // A text label names the input (a text-only slot counts as text).
          "aria-label": checkboxInputName(ariaLabel, labelSlot === undefined ? label : slotText(labelSlot)),
        }),
      ]);
    };
  },
});

/**
 * Figma Checkbox/Mark on its own (16px), React: CheckboxMarkIndicator. The visual control for rows that own the
 * interaction themselves (multi-select menu items); decorative, the row carries the state. Takes `class` and `data-*`.
 */
export const CheckboxMarkIndicator = defineComponent({
  name: "CheckboxMarkIndicator",
  inheritAttrs: false,
  props: {
    checked: { type: Boolean, default: false },
    indeterminate: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
  },
  setup(props, { attrs }) {
    return () => h("span", {
      ...dataAttrs(attrs),
      class: ["zen-checkbox-mark", attrs.class],
      ...checkboxMarkModel({ checked: props.checked, indeterminate: props.indeterminate, disabled: props.disabled }),
      "aria-hidden": "true",
    }, [markBox(props.checked, props.indeterminate)]);
  },
});
