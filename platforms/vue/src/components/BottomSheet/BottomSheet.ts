import { defineComponent, h, onMounted, ref, shallowRef, useId, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import { bottomSheetActionOrder, bottomSheetInitialSelector, sheetDragDismisses, typographyStyles, type BottomSheetSize, type BottomSheetType, type IconName } from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs, restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { useModal, useOverlayHost } from "../../_shared/modal";
import { SearchShapeProvider } from "../../_shared/search-shape";
import { hasContent, slotContent } from "../../_shared/slots";
import { Button } from "../Button/Button";
import type { DialogAction } from "../Dialog/Dialog";
import { Icon } from "../Icon/Icon";
import { usePresence } from "../Motion/usePresence";
import { TopNavigationActionButton } from "../TopNavigation/TopNavigation";

export type { BottomSheetSize, BottomSheetType } from "@zen-ds/core";

type Content = string | number | VNode;

/** One row of an Action sheet (React: BottomSheetItem). An app keeps these in a ref: text or a VNode, never VNodeChild. */
export interface BottomSheetItem {
  id: string;
  label: Content;
  /** A second line under the label (Figma Subtext: Caption/Regular), a short consequence or why the item is off. */
  caption?: Content;
  /** Leading icon: an icon name or a vnode. */
  icon?: IconName | VNode;
  /** Trailing content (Figma Trailing): a hint, badge or chevron. */
  trailing?: Content;
  disabled?: boolean;
  /** Destructive items use Negative content. */
  destructive?: boolean;
}

const filled = (value: unknown) => value !== 0 && hasContent(value as VNodeChild);

/**
 * One Figma Primitives/Sheet-Actions/Item (4059:17214), React: SheetActionRow. A 48px row whose content is the Popover
 * item's (icon, Label Body/Base/Medium, Subtext Caption/Regular). The action sheet's `items` draw it, and so does Menu on
 * a phone. `label` and `caption` take text or a slot of the same name; `icon` (already drawn, 24px in the sheet) and
 * `trailing` are slots. Attributes and listeners (`disabled`, `aria-pressed`, `@click`) go to the `<button>`.
 */
export const SheetActionRow = defineComponent({
  name: "SheetActionRow",
  inheritAttrs: false,
  props: {
    label: { type: [String, Number, Object] as PropType<Content> },
    /** Figma Subtext: a second line in Caption/Regular. */
    caption: { type: [String, Number, Object] as PropType<Content> },
    /** Figma State=Single-Selected: Active/Accent/Subtle and a check. */
    selected: { type: Boolean, default: false },
    /** Content/Negative/Light (Delete, Remove). */
    destructive: { type: Boolean, default: false },
    type: { type: String as PropType<"button" | "submit" | "reset">, default: "button" },
  },
  slots: Object as SlotsType<{ label?: () => VNodeChild; caption?: () => VNodeChild; icon?: () => VNodeChild; trailing?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const caption = slotContent(slots.caption) ?? props.caption;
      const trailing = slotContent(slots.trailing);
      const labelText = h("span", { class: `zen-bottom-sheet__item-label ${typographyStyles["Body/Base/Medium"]}` }, [slotContent(slots.label) ?? props.label]);
      return h("button", {
        ...restAttrs(attrs),
        type: props.type,
        class: ["zen-bottom-sheet__item", attrs.class],
        style: attrs.style,
        "data-selected": props.selected ? "true" : undefined,
        "data-destructive": props.destructive ? "true" : undefined,
      }, [
        slotContent(slots.icon),
        filled(caption)
          ? h("span", { class: "zen-bottom-sheet__item-content" }, [labelText, h("span", { class: `zen-bottom-sheet__item-caption ${typographyStyles["Caption/Regular"]}` }, [caption])])
          : labelText,
        trailing ? h("span", { class: "zen-bottom-sheet__item-trailing" }, [trailing]) : null,
        props.selected ? h(Icon, { class: "zen-bottom-sheet__check", name: "icon-check-line", decorative: true }) : null,
      ]);
    };
  },
});

const actionProp = { type: Object as PropType<DialogAction> };

/**
 * Figma Bottom-Sheet (4059:14161), React: BottomSheet. Background/Container, top corners 28, over the Overlay scrim:
 * Top-Indicator (the grabber) · Header-Bar (Heading/3 + 44px close) · Search · Body (Modal: the default slot · Action:
 * `items`, 48px rows) · Footer (Large buttons). `open` (`v-model:open`) shows it; Escape, the scrim, the close button,
 * a drag down and an action without its own `onClick` emit `openChange` / `update:open` false and `close`; an item emits
 * `select` and closes the sheet unless `keep-open`. Focus is trapped (the shared modal behaviour) and starts on
 * `data-autofocus`, else the Search or the first field of a form sheet, else the sheet itself. Modal + `on-submit`: the
 * body and footer become a `<form>` and the primary action submits it. Inside a device frame it opens in that frame;
 * `inline` keeps it in its nearest positioned ancestor. `title`, `header`, `search` and `footer` take slots (`title` text
 * too). Only `class` and `data-*` reach the sheet.
 */
export const BottomSheet = defineComponent({
  name: "BottomSheet",
  inheritAttrs: false,
  props: {
    /** Whether it is shown (`v-model:open`); left out, it shows while mounted (`v-if`). */
    open: { type: Boolean, default: undefined },
    /** Figma Header-Bar heading (Heading/3); with a `header` slot, the sheet's accessible name only. The `title` slot takes any content. */
    title: { type: [String, Number] },
    type: { type: String as PropType<BottomSheetType>, default: "modal" },
    size: { type: String as PropType<BottomSheetSize>, default: "flex" },
    /** Action type: Figma Items slot. Without items, the action body holds the default slot (a Menu's rows on a phone). */
    items: { type: Array as PropType<BottomSheetItem[]>, default: () => [] },
    /** Action type: the item shown as Single-Selected (Active/Accent/Subtle + check). */
    selectedId: { type: String },
    /** Action type: an item emits `select` and the sheet stays open. */
    keepOpen: { type: Boolean, default: false },
    primaryAction: actionProp,
    secondaryAction: actionProp,
    /** Figma .Primitives/Bottom-Sheet/Actions Direction. */
    actionsDirection: { type: String as PropType<"horizontal" | "vertical">, default: "horizontal" },
    /** Modal type: makes the sheet a form (same contract as ModalForm `on-submit`); the default is prevented. */
    onSubmit: { type: Function as PropType<(event: Event) => void> },
    /** Scrim tap, Escape and drag-down dismiss (default true). */
    dismissible: { type: Boolean, default: true },
    /** Render inside the nearest positioned ancestor instead of the viewport (embedded demos). */
    inline: { type: Boolean, default: false },
    /** Accessible name of the close button. Default: the locale's “Close”. */
    closeLabel: { type: String },
  },
  emits: {
    openChange: (open: boolean) => typeof open === "boolean",
    "update:open": (open: boolean) => typeof open === "boolean",
    close: () => true,
    select: (item: BottomSheetItem) => Boolean(item),
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; title?: () => VNodeChild; header?: () => VNodeChild; search?: () => VNodeChild; footer?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    const id = useId();
    const panel = shallowRef<HTMLElement | null>(null);
    const setOpen = (next: boolean) => {
      emit("openChange", next);
      emit("update:open", next);
      if (!next) emit("close");
    };
    const shown = () => props.open ?? true;
    const client = ref(false);
    onMounted(() => { client.value = true; });
    const presence = usePresence(shown, 200);
    // Inside a device frame (`[data-zen-overlay-root]`) the sheet opens in that frame, as Dialog and Menu do; elsewhere in
    // the Zen portal. `inline` keeps it in its nearest positioned ancestor.
    const host = useOverlayHost(() => presence.value.mounted && !props.inline);
    // A slot is not called outside the render: the Search slot counts as given when the parent passes one.
    const initialSelector = () => bottomSheetInitialSelector({ type: props.type, form: Boolean(props.onSubmit), search: Boolean(slots.search) });
    useModal(() => shown() && (props.inline ? client.value : host.ready.value), panel, () => props.dismissible, setOpen, initialSelector, () => ({ isolate: !props.inline, container: host.container.value }));
    // Drag the grabber/header down to dismiss (past 96px or a quarter of the sheet).
    let drag: { y: number; id: number } | null = null;
    const offset = ref(0);
    const onDragStart = (event: PointerEvent) => {
      if (!props.dismissible || (event.target as HTMLElement).closest("button")) return;
      drag = { y: event.clientY, id: event.pointerId };
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    };
    const onDragMove = (event: PointerEvent) => { if (drag) offset.value = Math.max(0, event.clientY - drag.y); };
    const onDragEnd = () => {
      if (!drag) return;
      drag = null;
      const height = panel.value?.offsetHeight ?? 400;
      if (sheetDragDismisses(offset.value, height)) setOpen(false);
      offset.value = 0;
    };
    return () => {
      const { mounted, phase } = presence.value;
      if (!mounted || !client.value) return null;
      const closing = phase === "closing";
      const { type, primaryAction, secondaryAction, actionsDirection, items, selectedId } = props;
      const title = slotContent(slots.title) ?? props.title;
      const header = slotContent(slots.header);
      const search = slotContent(slots.search);
      const hasActions = type === "modal" && Boolean(primaryAction || secondaryAction);
      // Form mode (Modal type + on-submit), as in ModalForm: the primary submits the <form> instead of closing the sheet.
      const isForm = type === "modal" && Boolean(props.onSubmit);
      const actionButtons = hasActions
        ? h("div", { class: "zen-bottom-sheet__actions", "data-direction": actionsDirection, "data-count": primaryAction && secondaryAction ? 2 : 1 },
          bottomSheetActionOrder(primaryAction, secondaryAction, actionsDirection).map((action, index) => {
            if (!action) return null;
            const isPrimary = action === primaryAction;
            const submits = isPrimary && isForm;
            return h(Button, {
              key: index,
              appearance: "main",
              level: action.level ?? (isPrimary ? "primary" : "tertiary"),
              size: "lg",
              disabled: action.disabled,
              "data-autofocus": action.autoFocus ? "" : undefined,
              type: submits ? "submit" : "button",
              onClick: submits && !action.onClick ? undefined : () => (action.onClick ? action.onClick() : setOpen(false)),
            }, () => [action.label]);
          }))
        : null;
      const body = h("div", { class: "zen-bottom-sheet__body" }, [
        type === "action" && items.length
          ? h("ul", { class: "zen-bottom-sheet__items", role: "list" }, items.map((item) => {
            const selected = item.id === selectedId;
            return h("li", { key: item.id }, [h(SheetActionRow, {
              label: item.label,
              caption: item.caption,
              selected,
              destructive: item.destructive,
              "aria-pressed": selectedId !== undefined ? selected : undefined,
              disabled: item.disabled,
              onClick: () => { emit("select", item); if (!props.keepOpen) setOpen(false); },
            }, {
              icon: item.icon ? () => (typeof item.icon === "string" ? iconPart(undefined, item.icon) : item.icon) : undefined,
              trailing: filled(item.trailing) ? () => item.trailing : undefined,
            })]);
          }))
          : slotContent(slots.default),
      ]);
      const footerSlot = actionButtons ?? (type === "modal" ? slotContent(slots.footer) : null);
      const footer = footerSlot ? h("div", { class: "zen-bottom-sheet__footer" }, [footerSlot]) : null;
      const sheet = h("div", {
        ...dataAttrs(attrs),
        ref: panel,
        class: ["zen-bottom-sheet", attrs.class],
        "data-type": type,
        "data-size": props.size,
        "data-state": phase,
        "data-dragging": offset.value ? "true" : undefined,
        inert: closing,
        "aria-hidden": closing || undefined,
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": `${id}-title`,
        tabindex: -1,
        style: offset.value ? { transform: `translateY(${offset.value}px)` } : undefined,
      }, [
        h("div", { class: "zen-bottom-sheet__top", onPointerdown: onDragStart, onPointermove: onDragMove, onPointerup: onDragEnd, onPointercancel: onDragEnd }, [
          h("span", { class: "zen-bottom-sheet__grabber", "aria-hidden": "true" }),
          ...(header
            ? [h("h2", { id: `${id}-title`, class: "zen-bottom-sheet__hidden-title" }, [title]), header]
            : [h("div", { class: "zen-bottom-sheet__header" }, [
              h("h2", { id: `${id}-title`, class: `zen-bottom-sheet__title ${typographyStyles["Heading/3"]}` }, [title]),
              h("div", { class: "zen-bottom-sheet__close" }, [h(TopNavigationActionButton, { action: { icon: "icon-x-medium-line", label: props.closeLabel ?? t.value.close, onClick: () => setOpen(false) }, variant: "default" })]),
            ])]),
        ]),
        search ? h("div", { class: "zen-bottom-sheet__search" }, [h(SearchShapeProvider, { value: "rounded" }, () => [search])]) : null,
        ...(isForm
          ? [h("form", { class: "zen-bottom-sheet__form", onSubmit: (event: Event) => { event.preventDefault(); props.onSubmit?.(event); } }, [body, footer])]
          : [body, footer]),
      ]);
      const overlay = () => h("div", {
        class: "zen-bottom-sheet-overlay",
        "data-state": phase,
        "data-inline": props.inline || host.contained.value ? "true" : undefined,
        onPointerdown: (event: PointerEvent) => { if (!closing && props.dismissible && event.target === event.currentTarget) setOpen(false); },
      }, [sheet]);
      return props.inline ? overlay() : [host.anchor(), host.ready.value ? host.place(overlay()) : null];
    };
  },
});
