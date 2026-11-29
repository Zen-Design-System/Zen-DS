import { defineComponent, h, ref, shallowRef, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import {
  closePopupOnEscape, inputConditionIcon, inputContentClass, inputHelpClass, inputHelpIcon, inputLabelTooltipContent, inputLeadingTrailingModel,
  inputSizes, scaleKey, typographyStyles,
  type ControlBarSelectItemState, type ControlBarSelectItemTheme, type IconName, type InputConditionState, type InputContentState,
  type InputHelpTheme, type InputLeadingTrailingOptionShape, type TextAreaSize,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs, restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { useFieldDisabled } from "../../_shared/field-disabled";
import { iconPart } from "../../_shared/icon";
import { slotContent, slotText } from "../../_shared/slots";
import { useIconTooltip } from "../../_shared/tooltip";
import { Icon } from "../Icon/Icon";
import { Popover, type PopoverItemData } from "../Popover/Popover";
import { Tooltip } from "../Tooltip/Tooltip";
import { nodeProp } from "./props";

/** A Leading/Trailing picker option: `label`, `caption` and `flag` take text or a vnode, `icon` an icon name or a vnode. */
export type InputLeadingTrailingOption = InputLeadingTrailingOptionShape<string | number | VNode>;


/**
 * Figma `Primitives/Input/Label` (387:3651), React: InputLabel. Content (label · optional · tooltip icon) and an optional
 * right-aligned Action. The label text is the default slot; `tooltip` is `true` (the 12px info icon) or text (also a
 * hover/focus Tooltip), `action` text or the `action` slot. Only `data-*` attributes reach the root.
 */
export const InputLabel = defineComponent({
  name: "InputLabel",
  inheritAttrs: false,
  props: {
    /** The control the `<label>` names (its `for`). */
    id: { type: String },
    /** id of the `<label>` itself, for controls named with aria-labelledby. */
    labelId: { type: String },
    /** Figma `Optional`: appends the locale's "(Optional)". */
    optional: { type: Boolean, default: false },
    /** Figma `Tooltip-Icon`: `true` shows the info icon; text (or the `tooltip` slot) also shows it as a Tooltip. */
    tooltip: { type: [Boolean, String] as PropType<boolean | string>, default: false },
    /** Figma `Action`: a link or a text button, right-aligned (text or the `action` slot). */
    action: nodeProp,
    /** Figma `State=Disabled`: every part turns Content/Disabled. */
    disabled: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; tooltip?: () => VNodeChild; action?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const t = useZenLabels();
    return () => {
      const tooltipSlot = slotContent(slots.tooltip);
      const tooltip = tooltipSlot ?? props.tooltip;
      const tooltipContent = inputLabelTooltipContent(tooltip);
      const action = slotContent(slots.action) ?? props.action;
      const icon = () => h(Icon, { name: "icon-info-circle-line", size: "2xs", decorative: true });
      // The icon sits outside the <label> so hovering or focusing it never activates the field.
      const tooltipName = typeof tooltipContent === "string" ? tooltipContent : (tooltipSlot !== undefined ? slotText(tooltipSlot) : undefined) ?? t.value.moreInformation;
      const tooltipButton = () => {
        const tooltipProps: Record<string, unknown> = { size: "small" };
        const tooltipSlots: Record<string, () => VNodeChild> = { default: () => [h("button", { type: "button", class: "zen-input-label__tooltip", "aria-label": tooltipName }, [icon()])] };
        if (typeof tooltipContent === "string" || typeof tooltipContent === "number") tooltipProps.content = tooltipContent;
        else tooltipSlots.content = () => tooltipContent as VNodeChild;
        return h(Tooltip, tooltipProps, tooltipSlots);
      };
      return h("span", { ...dataAttrs(attrs), class: `zen-input-label ${typographyStyles["Body/Small/Regular"]}`, "data-state": props.disabled ? "disabled" : "default" }, [
        h("span", { class: "zen-input-label__content" }, [
          h("label", { class: "zen-input-label__text", for: props.id, id: props.labelId }, [slots.default?.(), props.optional ? h("span", { class: "zen-input-label__optional" }, t.value.optional) : null]),
          tooltipContent && !props.disabled
            ? tooltipButton()
            : tooltip ? h("span", { class: "zen-input-label__tooltip", "aria-hidden": "true" }, [icon()]) : null,
        ]),
        action ? h("span", { class: `zen-input-label__action ${typographyStyles["Body/Small/Bold"]}` }, [action]) : null,
      ]);
    };
  },
});

/**
 * Figma `.Primitives/Input/Help-Text`, React: InputHelpText. The message is the default slot; `theme` picks the icon and
 * tone (Negative is an alert), `characterLimit` the count at the end (text or the slot). Only `data-*` attributes reach
 * the root.
 */
export const InputHelpText = defineComponent({
  name: "InputHelpText",
  inheritAttrs: false,
  props: {
    id: { type: String },
    theme: { type: String as PropType<InputHelpTheme>, default: "neutral" },
    icon: { type: Boolean, default: true },
    characterLimit: nodeProp,
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; characterLimit?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const limit = slotContent(slots.characterLimit) ?? props.characterLimit;
      return h("p", { ...dataAttrs(attrs), id: props.id, class: inputHelpClass(props.theme), "data-tone": props.theme, role: props.theme === "negative" ? "alert" : undefined }, [
        h("span", { class: "zen-input-help__content" }, [
          props.icon ? h("span", { class: "zen-input-help__icon", "aria-hidden": "true" }, [h(Icon, { name: inputHelpIcon(props.theme), size: "xs", decorative: true })]) : null,
          h("span", null, [slots.default?.()]),
        ]),
        // Character-Limitation stays Caption/Regular in Content/Neutral/Light for every theme.
        limit !== undefined && limit !== null ? h("span", { class: `zen-input-help__limit ${typographyStyles["Caption/Regular"]}` }, [limit]) : null,
      ]);
    };
  },
});

/**
 * `.Primitives/Input/Leading-Trailing`, React: InputLeadingTrailing. Three behaviours, chosen per use case:
 * - picker: `options` → a button (label + chevron) that opens the option list (`v-model:value`, `@value-change`);
 * - action: an `onClick` handler (`@click`) → a button that runs the caller's action (filter, show password…);
 * - decorative: neither, or `:interactive="false"` → a plain slot; a click on it focuses the field.
 * `icon`, `flag` and `label` take text (an icon name for `icon`) or the slot of the same name; the default slot sits in
 * the elements frame. `aria-label`, `aria-haspopup` and `aria-expanded` go to the button; only `data-*` reach the root.
 */
export const InputLeadingTrailing = defineComponent({
  name: "InputLeadingTrailing",
  inheritAttrs: false,
  props: {
    /** Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<TextAreaSize>, default: "md" },
    active: { type: Boolean, default: true },
    /** An icon name (drawn at the slot's icon size); the `icon` slot takes any node. */
    icon: { type: String as PropType<IconName | string> },
    flag: nodeProp,
    label: nodeProp,
    /** Explicit Figma Label axis. Omit the label while keeping the slot/icon. */
    showLabel: { type: Boolean, default: true },
    dropdown: { type: Boolean, default: false },
    /** Explicit Figma Dropdown axis. */
    showDropdown: { type: Boolean, default: undefined },
    /** Makes a labelled slot a picker: clicking it opens a list of these options (country code, unit, currency). */
    options: { type: Array as PropType<InputLeadingTrailingOption[]> },
    value: { type: String },
    /** Popover/Label above the options; also the button's accessible name prefix. */
    popoverLabel: { type: String },
    /** Open the picker towards the start (leading) or end (trailing) of the field. */
    align: { type: String as PropType<"start" | "end">, default: "end" },
    disabled: { type: Boolean, default: false },
    /** Whether the slot is clickable. Defaults to true for a labelled slot with `options` or any slot with `@click`. */
    interactive: { type: Boolean, default: undefined },
    /** Action slot (no list), e.g. a filter or visibility toggle (`@click`). Makes the slot clickable unless `:interactive="false"`. */
    onClick: { type: Function as PropType<(event: MouseEvent) => void> },
  },
  emits: {
    valueChange: (_value: string, _option: InputLeadingTrailingOption) => true,
    "update:value": (_value: string) => true,
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; icon?: () => VNodeChild; flag?: () => VNodeChild; label?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const fieldDisabled = useFieldDisabled();
    const open = ref(false);
    const anchor = shallowRef<HTMLButtonElement | null>(null);
    const model = () => {
      const children = slotContent(slots.default);
      return inputLeadingTrailingModel({
        size: props.size, active: props.active, disabled: props.disabled, fieldDisabled: fieldDisabled(),
        label: slotContent(slots.label) ?? props.label, showLabel: props.showLabel, dropdown: props.dropdown, showDropdown: props.showDropdown,
        hasChildren: children !== undefined, options: props.options, value: props.value, popoverLabel: props.popoverLabel,
        interactive: props.interactive, hasOnClick: Boolean(props.onClick), ariaLabel: attrs["aria-label"] as string | undefined, open: open.value,
      });
    };
    // Icon-only slots show their name as a tooltip (Zen rule); labelled slots already read.
    const tip = useIconTooltip(() => model().tooltipLabel);
    return () => {
      const slot = model();
      const label = slotContent(slots.label) ?? props.label;
      const current = slot.current;
      const icon = current?.icon !== undefined && current.icon !== null ? iconPart(undefined, current.icon as IconName, { size: slot.iconSize }) : iconPart(slots.icon, props.icon, { size: slot.iconSize });
      const flag = current?.flag ?? slotContent(slots.flag) ?? props.flag;
      const content = [
        flag, icon,
        slot.hasElements ? h("span", { class: "zen-input-leading-trailing__elements" }, [
          slot.hasLabel ? h("span", { class: slot.labelClass }, [current ? current.label : label]) : null,
          slots.default?.(),
          slot.resolvedDropdown ? h("span", { class: "zen-input-leading-trailing__dropdown" }, [h(Icon, { name: slot.dropdownIcon, size: slot.dropdownIconSize, decorative: true })]) : null,
        ]) : null,
      ];
      if (!slot.interactive) return h("span", { ...dataAttrs(attrs), class: "zen-input-leading-trailing", ...slot.attributes }, content);
      if (!slot.isPicker) {
        return h("button", tip.bind({
          ...dataAttrs(attrs), type: "button", class: "zen-input-leading-trailing zen-input-leading-trailing--interactive", ...slot.attributes,
          disabled: slot.disabled, "aria-label": attrs["aria-label"], "aria-haspopup": attrs["aria-haspopup"], "aria-expanded": attrs["aria-expanded"],
          onClick: props.onClick,
        }), [...content, tip.tooltip()]);
      }
      return h("span", { ...dataAttrs(attrs), class: "zen-input-leading-trailing__picker", "data-open": open.value ? "true" : "false", "data-align": props.align }, [
        h("button", tip.bind({
          ref: anchor, type: "button", class: "zen-input-leading-trailing zen-input-leading-trailing--interactive", ...slot.attributes,
          disabled: slot.disabled, "aria-haspopup": "listbox", "aria-expanded": open.value, "aria-label": slot.pickerName,
          onClick: (event: MouseEvent) => { open.value = !open.value; props.onClick?.(event); },
          onKeydown: (event: KeyboardEvent) => {
            if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !open.value) { event.preventDefault(); open.value = true; }
            // Opened with the mouse, focus may still be on this button: Escape closes the picker only.
            if (open.value) closePopupOnEscape(event, () => { open.value = false; });
          },
        }), [...content, tip.tooltip()]),
        h(Popover, {
          class: "zen-input-leading-trailing__popover",
          align: props.align === "end" ? "end" : "start",
          open: open.value,
          onOpenChange: (next: boolean) => { open.value = next; },
          anchorRef: anchor,
          autoFocus: true,
          label: props.popoverLabel,
          // Escape in the list closes the picker only and hands focus back to its button (never the field's Dialog).
          onKeydown: (event: KeyboardEvent) => closePopupOnEscape(event, () => { open.value = false; anchor.value?.focus(); }),
          items: (props.options ?? []).map((option): PopoverItemData => ({ id: option.value, label: option.label as PopoverItemData["label"], caption: option.caption as PopoverItemData["caption"], leading: (option.flag ?? option.icon) as PopoverItemData["leading"], selected: option.value === props.value })),
          onSelect: (item: PopoverItemData) => {
            const option = props.options!.find((entry) => entry.value === item.id)!;
            emit("valueChange", option.value, option);
            emit("update:value", option.value);
            open.value = false;
            anchor.value?.focus();
          },
        }),
      ]);
    };
  },
});

/** Figma `.Primitives/Input/Input-Content/Default`, React: InputContent. `text` is text or the `text` slot. */
export const InputContent = defineComponent({
  name: "InputContent",
  inheritAttrs: false,
  props: {
    /** Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<TextAreaSize>, default: "md" },
    state: { type: String as PropType<InputContentState>, default: "default" },
    text: { type: [String, Number] as PropType<string | number>, default: "Content" },
    cursor: { type: Boolean, default: true },
  },
  slots: Object as SlotsType<{ text?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const size = scaleKey(props.size, inputSizes);
      const caret = () => h("span", { class: "zen-input-content__cursor", "aria-hidden": "true" });
      // Figma: Focused shows the caret before the placeholder, Typing after the typed text.
      return h("span", { ...dataAttrs(attrs), class: inputContentClass(size), "data-size": size, "data-state": props.state }, [
        props.cursor && props.state === "focused" ? caret() : null,
        slotContent(slots.text) ?? props.text,
        props.cursor && props.state === "typing" ? caret() : null,
      ]);
    };
  },
});

/**
 * Figma `Control-Bar/Select-Item`, React: ControlBarSelectItem. A square toggle of a control bar; `icon` is an icon name
 * (drawn at 20px) or the `icon` slot. Name it with `aria-label`. Attributes and listeners go to the `<button>`.
 */
export const ControlBarSelectItem = defineComponent({
  name: "ControlBarSelectItem",
  inheritAttrs: false,
  props: {
    theme: { type: String as PropType<ControlBarSelectItemTheme>, default: "subtle" },
    state: { type: String as PropType<ControlBarSelectItemState>, default: "default" },
    icon: { type: String as PropType<IconName> },
  },
  slots: Object as SlotsType<{ icon?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => h("button", { ...restAttrs(attrs), style: attrs.style, type: "button", class: ["zen-control-bar-item", attrs.class], "data-tone": props.theme, "data-state": props.state }, [iconPart(slots.icon, props.icon, { size: "base" })]);
  },
});

/** Figma Input-Conditions Condition-Item, React: InputConditionItem. `label` is text or the `label` slot. */
export const InputConditionItem = defineComponent({
  name: "InputConditionItem",
  inheritAttrs: false,
  props: {
    label: nodeProp,
    state: { type: String as PropType<InputConditionState>, default: "default" },
  },
  slots: Object as SlotsType<{ label?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => h("li", { ...dataAttrs(attrs), class: "zen-input-condition", "data-state": props.state }, [
      h(Icon, { name: inputConditionIcon(props.state), size: "sm", decorative: true }),
      h("span", { class: `zen-input-condition__text ${typographyStyles["Body/Small/Regular"]}` }, [slotContent(slots.label) ?? props.label]),
    ]);
  },
});

/** Figma Input-Conditions, React: InputConditions. An Item-List of InputConditionItems (the default slot). */
export const InputConditions = defineComponent({
  name: "InputConditions",
  inheritAttrs: false,
  props: {
    state: { type: String as PropType<"default">, default: "default" },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => h("ul", { ...dataAttrs(attrs), class: "zen-input-conditions", "data-state": props.state }, [slots.default?.()]);
  },
});
