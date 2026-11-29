import { defineComponent, h, mergeProps, shallowRef, type PropType, type SlotsType, type VNodeChild } from "vue";
import { toggleActivationKey, toggleButtonModel, toggleModel, toggleName, type IconName, type ToggleSize, type ToggleState, type ToggleTheme } from "@zen-ds/core";
import { boolAttr } from "../../_shared/attrs";
import { useControllableState } from "../../_shared/controllable";
import { iconPart } from "../../_shared/icon";
import { hasContent, slotContent, slotText } from "../../_shared/slots";

export { toggleSizes, toggleStates, toggleThemes, type ToggleSize, type ToggleState, type ToggleTheme } from "@zen-ds/core";

const checkedEmits = {
  checkedChange: (checked: boolean) => typeof checked === "boolean",
  "update:checked": (checked: boolean) => typeof checked === "boolean",
};

/**
 * Figma Toggle-Button (1523:104), React: ToggleButton. The switch alone: the span with role="switch" takes focus and is
 * announced; a hidden native checkbox inside carries the form value and fires the change. `checked` (v-model:checked)
 * or `default-checked`; emits `checkedChange` and `update:checked`. `size="xl"` draws `icon` (a name or the `icon`
 * slot) in its dot. As in React, `class` goes to the switch, `aria-labelledby` and `aria-describedby` name it, and
 * every other attribute and listener (`name`, `value`, `id`, `style`, `disabled`, `@change`…) goes to the input;
 * `aria-label` names both. Name it with `aria-label` or a visible label (`aria-labelledby`).
 */
export const ToggleButton = defineComponent({
  name: "ToggleButton",
  inheritAttrs: false,
  props: {
    /** On (true) or off (false), controlled; leave it out for an uncontrolled switch. */
    checked: { type: Boolean, default: undefined },
    /** Initial state when uncontrolled. */
    defaultChecked: { type: Boolean, default: false },
    /** Short (sm, md…) or Figma (small, medium…) spelling. XLarge (`xl`) is the 48px switch with an icon in its dot. */
    size: { type: String as PropType<ToggleSize>, default: "md" },
    /** XLarge only: an icon name in the dot; the `icon` slot takes any content. */
    icon: { type: String as PropType<IconName> },
    state: { type: String as PropType<ToggleState>, default: "default" },
  },
  emits: checkedEmits,
  slots: Object as SlotsType<{ icon?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const input = shallowRef<HTMLInputElement | null>(null);
    const checked = useControllableState(() => props.checked, props.defaultChecked, (next) => {
      emit("checkedChange", next);
      emit("update:checked", next);
    });
    const onInputChange = (event: Event) => {
      const target = event.target as HTMLInputElement;
      const next = target.checked;
      // Controlled, as React's: the input keeps `checked` until the parent takes the new value (the next render sets it).
      if (checked.controlled()) target.checked = checked.current.value;
      checked.set(next);
    };
    return () => {
      const { class: className, disabled, "aria-labelledby": labelledBy, "aria-describedby": describedBy, ...inputAttrs } = attrs;
      const selected = checked.current.value;
      const toggle = toggleButtonModel({ size: props.size, state: props.state, disabled: boolAttr(disabled), selected });
      const icon = toggle.showsIcon ? iconPart(slots.icon, props.icon) : null;
      return h("span", {
        class: ["zen-toggle-button", className],
        ...toggle.attributes,
        role: "switch",
        "aria-checked": selected ? "true" : "false",
        "aria-disabled": toggle.disabled ? "true" : undefined,
        "aria-label": inputAttrs["aria-label"],
        "aria-labelledby": labelledBy,
        "aria-describedby": describedBy,
        tabindex: toggle.tabIndex,
        onClick: (event: MouseEvent) => {
          if (toggle.disabled) return;
          const target = event.currentTarget as HTMLElement;
          // A click on the input itself comes from a surrounding <label> (or the forwarding below): keep focus on the
          // switch, so Space / Enter go on working after a click on the label text.
          if (event.target === input.value) {
            if (document.activeElement !== target) target.focus({ preventScroll: true });
            return;
          }
          // The visible track is a Figma primitive, not the hidden input: forward the press to the input and stop a
          // surrounding label's second activation.
          event.preventDefault();
          input.value?.click();
        },
        onKeydown: (event: KeyboardEvent) => {
          if (toggle.disabled || !toggleActivationKey(event.key)) return;
          event.preventDefault();
          input.value?.click();
        },
      }, [
        h("span", { class: "zen-toggle-button__track", "aria-hidden": "true" }, [
          h("span", { class: "zen-toggle-button__dot" }, [hasContent(icon) ? icon : null]),
        ]),
        // `hidden` takes the checkbox out of focus and the accessibility tree; it still submits with its form and still
        // toggles on .click() and from a surrounding <label>. The caller's @change runs first, as in React.
        h("input", mergeProps(inputAttrs, {
          ref: input,
          type: "checkbox",
          checked: selected,
          disabled: toggle.disabled,
          tabindex: -1,
          "aria-hidden": "true",
          hidden: true,
          onChange: onInputChange,
        })),
      ]);
    };
  },
});

/**
 * Figma Toggle (1526:5703), React: Toggle. A ToggleButton beside its label (Body/Base, Bold with `bold`) and an optional
 * caption (Caption/Regular); `theme="text-first"` puts the label first, as in a settings row. `label` and `caption` take
 * text or a slot of the same name; a text label names the switch. `class` goes to the row (a <label>); every other
 * attribute goes to the ToggleButton, as in React. It applies at once: no Save.
 */
export const Toggle = defineComponent({
  name: "Toggle",
  inheritAttrs: false,
  props: {
    /** On (true) or off (false), controlled; leave it out for an uncontrolled switch. */
    checked: { type: Boolean, default: undefined },
    /** Initial state when uncontrolled. */
    defaultChecked: { type: Boolean, default: false },
    /** Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<ToggleSize>, default: "sm" },
    /** XLarge only: an icon name in the dot; the `icon` slot takes any content. */
    icon: { type: String as PropType<IconName> },
    state: { type: String as PropType<ToggleState>, default: "default" },
    label: { type: [String, Number] },
    /** Short help under the label (Caption/Regular, Content/Neutral/Light). */
    caption: { type: [String, Number] },
    bold: { type: Boolean, default: false },
    theme: { type: String as PropType<ToggleTheme>, default: "text-first" },
  },
  emits: checkedEmits,
  slots: Object as SlotsType<{ label?: () => VNodeChild; caption?: () => VNodeChild; icon?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const onCheckedChange = (next: boolean) => {
      emit("checkedChange", next);
      emit("update:checked", next);
    };
    return () => {
      const { class: className, disabled, ...rest } = attrs;
      const toggle = toggleModel({ size: props.size, state: props.state, disabled: boolAttr(disabled), bold: props.bold });
      const labelSlot = slotContent(slots.label);
      const label = labelSlot ?? props.label;
      // React draws the caption when it is truthy.
      const caption = slotContent(slots.caption) ?? (props.caption || undefined);
      const control = h(ToggleButton, {
        ...rest,
        checked: props.checked,
        defaultChecked: props.defaultChecked,
        size: toggle.size,
        state: props.state,
        icon: props.icon,
        disabled,
        // A text label names the switch (a text-only slot counts as text).
        "aria-label": toggleName(labelSlot === undefined ? props.label : slotText(labelSlot), rest["aria-label"] as string | undefined),
        onCheckedChange,
      }, slots.icon ? { icon: slots.icon } : undefined);
      const content = h("span", { class: "zen-toggle__content" }, [
        h("span", { class: toggle.labelClass }, [label]),
        caption !== undefined ? h("span", { class: toggle.captionClass }, [caption]) : null,
      ]);
      return h("label", { class: ["zen-toggle", className], ...toggle.attributes, "data-tone": props.theme }, props.theme === "text-first" ? [content, control] : [control, content]);
    };
  },
});
