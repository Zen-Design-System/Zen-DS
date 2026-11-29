import { defineComponent, h, nextTick, shallowRef, watch, type PropType, type SlotsType, type VNodeChild } from "vue";
import { radioButtonCaptionClass, radioButtonInputName, radioButtonLabel, radioButtonLabelClass, radioButtonModel, radioMarkIcon, type RadioSide, type RadioState } from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { slotContent, slotText } from "../../_shared/slots";
import { Icon } from "../Icon/Icon";

export { radioStates, type RadioSide, type RadioState } from "@zen-ds/core";

/** Each controlled radio's `checked`, by its input. */
const controlled = new WeakMap<HTMLInputElement, () => boolean | undefined>();

/**
 * After a choice, every controlled radio of the group (same `name`, in the same form or page) shows its own `checked`
 * again, as React restores the group: a choice the parent refuses leaves the radio it had checked, not none.
 */
function restoreGroup(changed: HTMLInputElement) {
  const scope = changed.form ?? changed.ownerDocument;
  const group = changed.name ? scope.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${CSS.escape(changed.name)}"]`) : [changed];
  for (const input of group) {
    const checked = controlled.get(input)?.();
    if (checked !== undefined) input.checked = checked;
  }
}

/**
 * Figma Radio-Button/Text, React: RadioButton. The ring beside a label (Body/Base, Bold with `bold`) and an optional
 * caption (Caption/Regular), the ring on `radio-side`. Radios that share `name` are one group. Controlled with `checked`;
 * without it the radio stays native (`default-checked`), so the group keeps one selection as clicks and arrow keys move
 * it. Choosing it emits `checkedChange` and `update:checked` (true). `label` and `caption` take text or a slot of the
 * same name; `aria-label` names a mark-only radio. As in React, only `class` and `data-*` attributes reach the root.
 */
export const RadioButton = defineComponent({
  name: "RadioButton",
  inheritAttrs: false,
  props: {
    /** Controlled; leave it out for a native, uncontrolled radio. */
    checked: { type: Boolean, default: undefined },
    /** Initial state when uncontrolled. */
    defaultChecked: { type: Boolean, default: false },
    label: { type: [String, Number] },
    /** Short help under the label (Caption/Regular, Content/Neutral/Light). */
    caption: { type: [String, Number] },
    bold: { type: Boolean, default: false },
    radioSide: { type: String as PropType<RadioSide>, default: "left" },
    state: { type: String as PropType<RadioState>, default: "default" },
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
    watch(input, (element, previous) => {
      if (previous) controlled.delete(previous);
      if (element) controlled.set(element, () => props.checked);
    });
    const onChange = (event: Event) => {
      const next = (event.target as HTMLInputElement).checked;
      emit("checkedChange", next);
      emit("update:checked", next);
      // Controlled, as React's: after a choice the group follows `checked` again (the new value once the parent takes it).
      void nextTick(() => { if (input.value) restoreGroup(input.value); });
    };
    const mark = () => h("span", { class: "zen-radio-button__mark", "aria-hidden": "true" }, [
      h("span", { class: "zen-radio-button__ring" }, [h(Icon, { name: radioMarkIcon, size: "2xs", decorative: true })]),
    ]);
    return () => {
      const ariaLabel = attrs["aria-label"] as string | undefined;
      const labelSlot = slotContent(slots.label);
      const label = radioButtonLabel<VNodeChild>(labelSlot ?? props.label, ariaLabel);
      // React draws the caption when it is truthy.
      const caption = slotContent(slots.caption) ?? (props.caption || undefined);
      const radio = radioButtonModel({ checked: props.checked, defaultChecked: props.defaultChecked, state: props.state, disabled: props.disabled, side: props.radioSide });
      return h("label", { ...dataAttrs(attrs), class: ["zen-radio-button", attrs.class], ...radio.attributes }, [
        props.radioSide === "left" ? mark() : null,
        label !== undefined || caption !== undefined
          ? h("span", { class: "zen-radio-button__content" }, [
            label !== undefined ? h("span", { class: radioButtonLabelClass(props.bold) }, [label]) : null,
            caption !== undefined ? h("span", { class: radioButtonCaptionClass }, [caption]) : null,
          ])
          : null,
        props.radioSide === "right" ? mark() : null,
        h("input", {
          ref: input,
          type: "radio",
          name: props.name,
          value: props.value,
          // Uncontrolled: `defaultChecked` sets the first render only; the browser moves the selection after that.
          checked: props.checked ?? props.defaultChecked,
          disabled: radio.disabled,
          onChange,
          // A text label names the input (a text-only slot counts as text).
          "aria-label": radioButtonInputName(ariaLabel, labelSlot === undefined ? label : slotText(labelSlot)),
        }),
      ]);
    };
  },
});
