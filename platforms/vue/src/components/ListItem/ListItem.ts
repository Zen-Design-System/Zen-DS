import { defineComponent, h, useId, type PropType, type SlotsType, type VNodeArrayChildren, type VNodeChild } from "vue";
import {
  layoutSizing,
  listBoxModel,
  listInset,
  listItemCaptionClass,
  listItemTitleClass,
  listItemValueCaptionClass,
  listItemValueClass,
  listItemValueStyle,
  toggleListItemModel,
  withSizingVars,
  type ContentTone,
  type IconName,
  type LayoutSpan,
  type ListBoxColor,
  type ListBoxSurface,
  type ListBoxTheme,
  type ListInset,
  type Responsive,
  type ToggleSize,
} from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { iconPart } from "../../_shared/icon";
import { hasContent, slotContent } from "../../_shared/slots";
import { useGridCell } from "../Layout/Layout";
import { layoutSizingProps } from "../Layout/sizing-props";
import { ToggleButton } from "../Toggle/Toggle";

export { listBoxColors, listBoxSurfaces, listBoxThemes, type ListBoxColor, type ListBoxSurface, type ListBoxTheme, type ListInset } from "@zen-ds/core";

/** A slot's content, else the prop's value: React's `ReactNode` props are both in Vue. */
const contentOf = (slot: (() => VNodeChild) | undefined, value: VNodeChild): VNodeChild => slotContent(slot) ?? value;
const given = (value: VNodeChild) => value !== undefined && value !== null && value !== false && value !== "" && hasContent(value);

/** A plain list of List-Items (ul, no bullets), React: List. The container insets it sideways (ListBox does). */
export const List = defineComponent({
  name: "List",
  inheritAttrs: false,
  props: {
    /** @deprecated Rows keep Figma's spacing; this still gives them a horizontal padding for existing apps. */
    inset: { type: String as PropType<ListInset>, default: "auto" },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => h("ul", { ...restAttrs(attrs), class: ["zen-list", attrs.class], style: attrs.style, "data-inset": listInset(props.inset) }, [slots.default?.()]);
  },
});

/**
 * Figma List-Item (4080:11700), React: ListItem. Leading · Contents (title over caption) · Value · Trailing. With
 * `@click` or `href` the row is one action (Interactive=Yes). `title`, `caption`, `value` and `value-caption` take text or
 * a slot of the same name; `leading` an icon name or a slot (a Dock Icon, an Avatar); `trailing` is a slot. The default
 * slot replaces the title/caption stack.
 */
export const ListItem = defineComponent({
  name: "ListItem",
  inheritAttrs: false,
  props: {
    title: { type: [String, Number] },
    /** Lines the title may take before it truncates: 1 (Figma's one line) or 2. */
    titleLines: { type: Number as PropType<1 | 2>, default: 1 },
    caption: { type: [String, Number] },
    leading: { type: String as PropType<IconName> },
    /** A value at the row's end, read with the title ("+94,860,000 VND"). */
    value: { type: [String, Number] },
    /** The line under `value`. */
    valueCaption: { type: [String, Number] },
    /** Colour of `value`, a Color/Content tone ("negative-light"). */
    valueTone: { type: String as PropType<ContentTone>, default: "strongest" },
    /** Figma State=Selected; interactive rows only. */
    selected: { type: Boolean, default: false },
    /** `@click`: the row is one action. */
    onClick: { type: Function as PropType<(event: MouseEvent) => void> },
    /** Renders the row as a link. */
    href: { type: String },
    /** "li" (default, inside <List>) or "div" on its own. */
    as: { type: String as PropType<"li" | "div">, default: "li" },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; title?: () => VNodeChild; caption?: () => VNodeChild; leading?: () => VNodeChild; value?: () => VNodeChild; valueCaption?: () => VNodeChild; trailing?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const leading = iconPart(slots.leading, props.leading);
      const caption = contentOf(slots.caption, props.caption);
      const value = contentOf(slots.value, props.value);
      const valueCaption = contentOf(slots.valueCaption, props.valueCaption);
      const trailing = slotContent(slots.trailing);
      const custom = slotContent(slots.default);
      const hasValue = value !== undefined && value !== null;
      const hasValueCaption = valueCaption !== undefined && valueCaption !== null;
      const body: VNodeArrayChildren = [
        given(leading) ? h("span", { class: "zen-list-item__leading" }, [leading]) : null,
        h("span", { class: "zen-list-item__contents" }, custom ? [custom] : [
          h("span", { class: listItemTitleClass }, [contentOf(slots.title, props.title)]),
          given(caption) ? h("span", { class: listItemCaptionClass }, [caption]) : null,
        ]),
        hasValue || hasValueCaption ? h("span", { class: "zen-list-item__value" }, [
          hasValue ? h("span", { class: listItemValueClass, style: listItemValueStyle(props.valueTone) }, [value]) : null,
          hasValueCaption ? h("span", { class: listItemValueCaptionClass }, [valueCaption]) : null,
        ]) : null,
      ];
      const interactive = Boolean(props.onClick || props.href);
      const current = props.selected ? "true" : undefined;
      return h(props.as, {
        ...restAttrs(attrs),
        class: ["zen-list-item", attrs.class],
        style: attrs.style,
        "data-selected": props.selected ? "true" : undefined,
        "data-interactive": interactive ? "true" : undefined,
        "data-title-lines": props.titleLines === 2 ? "2" : undefined,
      }, [
        props.href
          ? h("a", { class: "zen-list-item__wrapper", href: props.href, onClick: props.onClick, "aria-current": current }, body)
          : props.onClick
            // aria-current, like the link row: the selected row is the current item, not a pressed toggle.
            ? h("button", { type: "button", class: "zen-list-item__wrapper", onClick: props.onClick, "aria-current": current }, body)
            : h("span", { class: "zen-list-item__wrapper" }, body),
        trailing ? h("span", { class: "zen-list-item__trailing" }, [trailing]) : null,
      ]);
    };
  },
});

/**
 * Figma Component/List-Box (14922:75297), React: ListBox. The box that holds a list of rows: `header` and `footer` slots
 * around the body (the default slot, usually a <List>). `theme`, `color` and `surface` are Figma's Theme, Color and
 * Surface; it sizes and spans like a Stack.
 */
export const ListBox = defineComponent({
  name: "ListBox",
  inheritAttrs: false,
  props: {
    theme: { type: String as PropType<ListBoxTheme>, default: "default" },
    color: { type: String as PropType<ListBoxColor>, default: "neutral" },
    surface: { type: String as PropType<ListBoxSurface>, default: "default" },
    /** "div" (default) or "section" when the box is a titled region (give it aria-labelledby). */
    as: { type: String as PropType<"div" | "section">, default: "div" },
    width: layoutSizingProps.width,
    minWidth: layoutSizingProps.minWidth,
    maxWidth: layoutSizingProps.maxWidth,
    alignSelf: layoutSizingProps.alignSelf,
    /** Columns of its Grid (a count, or "full"). */
    span: { type: [Number, String, Object] as PropType<Responsive<LayoutSpan>> },
    /** Rows of its Grid. */
    rowSpan: { type: [Number, Object] as PropType<Responsive<number>> },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; header?: () => VNodeChild; footer?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const cell = useGridCell(props);
    return () => {
      const sizing = layoutSizing({ width: props.width, minWidth: props.minWidth, maxWidth: props.maxWidth, alignSelf: props.alignSelf });
      const header = slotContent(slots.header);
      const footer = slotContent(slots.footer);
      return h(props.as, {
        ...restAttrs(attrs),
        ...sizing.attributes,
        ...cell.value.attributes,
        style: withSizingVars(attrs.style as Record<string, unknown> | undefined, { ...sizing.vars, ...cell.value.vars }),
        ...listBoxModel(props.theme, props.color, props.surface),
        class: ["zen-list-box", attrs.class],
      }, [
        header ? h("div", { class: "zen-list-box__header" }, [header]) : null,
        h("div", { class: "zen-list-box__body" }, [slots.default?.()]),
        footer ? h("div", { class: "zen-list-box__footer" }, [footer]) : null,
      ]);
    };
  },
});

/**
 * A settings row whose whole surface is one switch, React: ToggleListItem. A ListItem (leading, title, caption) with a
 * ToggleButton in its trailing slot; the row is a <label> around it, so a press anywhere flips the switch, which keeps
 * the focus ring and Space / Enter (APG Switch). The title names the switch and the caption describes it. `checked`
 * (v-model:checked) or `default-checked`; emits `checkedChange` and `update:checked`. `title`, `caption` and `leading`
 * take text (an icon name for `leading`) or a slot of the same name. Attributes and listeners go to the root row.
 */
export const ToggleListItem = defineComponent({
  name: "ToggleListItem",
  inheritAttrs: false,
  props: {
    /** What the switch turns on or off (Body/Base/Bold, one line); it names the switch. */
    title: { type: [String, Number] },
    /** One line under the title (Body/Small/Regular): what the setting does. It describes the switch. */
    caption: { type: [String, Number] },
    /** Before the text: an icon name, or the `leading` slot (a Dock Icon). */
    leading: { type: String as PropType<IconName> },
    /** Controlled on/off state; leave it out for an uncontrolled switch. */
    checked: { type: Boolean, default: undefined },
    /** Initial state when uncontrolled. */
    defaultChecked: { type: Boolean, default: false },
    /** The row and its switch do nothing; the switch shows Disabled. */
    disabled: { type: Boolean, default: false },
    /** Toggle-Button size. */
    toggleSize: { type: String as PropType<ToggleSize>, default: "md" },
    /** Form field name of the switch's checkbox (submitted as "on" while checked). */
    name: { type: String },
    /** "li" (default, inside <List>) or "div" on its own. */
    as: { type: String as PropType<"li" | "div">, default: "li" },
  },
  emits: {
    checkedChange: (checked: boolean) => typeof checked === "boolean",
    "update:checked": (checked: boolean) => typeof checked === "boolean",
  },
  slots: Object as SlotsType<{ title?: () => VNodeChild; caption?: () => VNodeChild; leading?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const id = useId();
    const onCheckedChange = (next: boolean) => {
      emit("checkedChange", next);
      emit("update:checked", next);
    };
    return () => {
      const leading = iconPart(slots.leading, props.leading);
      // React draws the caption (and describes the switch with it) when it is truthy.
      const caption = slotContent(slots.caption) ?? (props.caption || undefined);
      const row = toggleListItemModel(id, { disabled: props.disabled, hasCaption: caption !== undefined });
      return h(props.as, { ...restAttrs(attrs), class: ["zen-list-item", "zen-toggle-list-item", attrs.class], style: attrs.style, ...row.attributes }, [
        h("label", { class: "zen-list-item__wrapper" }, [
          given(leading) ? h("span", { class: "zen-list-item__leading" }, [leading]) : null,
          h("span", { class: "zen-list-item__contents" }, [
            h("span", { id: row.titleId, class: listItemTitleClass }, [contentOf(slots.title, props.title)]),
            caption !== undefined ? h("span", { id: row.captionId, class: listItemCaptionClass }, [caption]) : null,
          ]),
          h("span", { class: "zen-list-item__trailing" }, [
            h(ToggleButton, {
              checked: props.checked,
              defaultChecked: props.defaultChecked,
              disabled: props.disabled,
              size: props.toggleSize,
              name: props.name,
              "aria-labelledby": row.titleId,
              "aria-describedby": row.captionId,
              onCheckedChange,
            }),
          ]),
        ]),
      ]);
    };
  },
});
