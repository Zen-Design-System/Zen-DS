import { cloneVNode, Comment, defineComponent, h, inject, isVNode, onBeforeUnmount, onMounted, provide, ref, shallowRef, Teleport, useId, watch, type InjectionKey, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import {
  enabledMenuItems, flatMenuItems, isMenuTypeaheadKey, MENU_ITEM, menuIdFrom, menuKeyTarget, menuTriggerName, menuTypeaheadIndex, sameMenuPlacement, typographyStyles, watchMenuPlacement,
  type IconName, type MenuPlacement, type MenuPlacementStyle, type MenuTypeahead,
} from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { resolveElement } from "../../_shared/element-ref";
import { iconPart } from "../../_shared/icon";
import { useDismissableLayer } from "../../_shared/layers";
import { usePhoneSheet } from "../../_shared/phone-sheet";
import { slotContent } from "../../_shared/slots";
import { BottomSheet, SheetActionRow } from "../BottomSheet/BottomSheet";
import { Divider } from "../Divider/Divider";
import { Icon } from "../Icon/Icon";
import { usePresence } from "../Motion/usePresence";
import { PopoverItem } from "../Popover/Popover";
import { useExclusivePopover } from "../Popover/useExclusivePopover";
import { ZenPortal } from "../Portal/Portal";

type Content = string | number | VNode;

/** One action in a Menu (React: MenuItemData). An app keeps these in a ref: text or a VNode, never VNodeChild. */
export type MenuItemData = {
  type?: "item";
  /** Stable id, handed back with `select`. */
  id: string;
  /** The action, verb first (“Duplicate”, “Move to…”). One line: a long label ends in “…”. */
  label: string;
  /** Leading icon: an icon name (drawn at 20px) or a vnode. Give every item of a menu an icon, or none. */
  icon?: IconName | VNode;
  /** A second line with a short consequence (“Anyone with the link can view”). */
  caption?: Content;
  /** Keyboard shortcut shown on the right (“⌘D”). Display only: the app wires the shortcut itself. */
  shortcut?: string;
  /** Destructive action (Delete, Remove): Content/Negative text. Put it last, after a separator. */
  danger?: boolean;
  /** Not available right now: dimmed and skipped by the arrow keys. */
  disabled?: boolean;
  /** Runs when the item is chosen (click, Enter or Space), before the Menu's `select`; then the menu closes. */
  onSelect?: () => void;
};
/** A line between groups of items. */
export type MenuSeparatorData = { type: "separator"; id?: string };
/** Items under a small label (“Share”, “Danger zone”). The label names the group; it is not a heading. */
export type MenuGroupData = { type: "group"; id?: string; label: string; items: Array<MenuItemData | MenuSeparatorData> };
/** An entry of `items`: an item, `{ type: "separator" }` or `{ type: "group", label, items }`. */
export type MenuEntry = MenuItemData | MenuSeparatorData | MenuGroupData;

/** `sheet`: the menu is a phone's Bottom Sheet, so its entries draw Sheet-Actions rows; `autoFocusId` starts there. */
type MenuContextValue = { choose: (item: MenuItemData) => void; sheet?: boolean; autoFocusId?: string };
const menuKey: InjectionKey<() => MenuContextValue | null> = Symbol("zen-menu");

/** Provides the menu context to its slot, read at render time (React: MenuContext). Renders nothing of its own. */
const MenuScope = defineComponent({
  name: "MenuScope",
  props: { value: { type: Object as PropType<MenuContextValue>, required: true } },
  setup(props, { slots }) {
    provide(menuKey, () => props.value);
    return () => slots.default?.();
  },
});
const useMenuContext = () => inject(menuKey, () => null);

const FOCUSABLE = "button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])";

/** The first element of a slot (the trigger), or undefined. */
function firstVNode(nodes: VNodeChild): VNode | undefined {
  for (const node of ([] as VNodeChild[]).concat(nodes)) {
    if (Array.isArray(node)) { const inner = firstVNode(node); if (inner) return inner; continue; }
    if (isVNode(node) && node.type !== Comment) return node;
  }
  return undefined;
}

const px = (value: number | "auto") => (typeof value === "number" ? `${value}px` : value);
const menuStyle = (style: MenuPlacementStyle | undefined) => (style ? { top: px(style.top), bottom: px(style.bottom), left: px(style.left), right: px(style.right) } : undefined);

/**
 * An action menu (WAI-ARIA menu button), React: Menu. The `trigger` slot holds the control that opens it (a Button or an
 * IconButton with an aria-label, which names the menu too); it receives aria-haspopup, aria-expanded and aria-controls and
 * the opening keys (Enter · Space · ↓ first item, ↑ last item). `items` (or MenuItem, MenuSeparator and MenuGroup in the
 * default slot) open on the Popover surface in the overlay portal (in a device frame marked `data-zen-overlay-root`, in
 * that frame), 4px below the trigger, flipped when there is no room. ↓ ↑ Home End and typing move between the items;
 * choosing one emits `select` (after the item's own `onSelect`), closes the menu and returns focus to the trigger.
 * `v-model:open` (or `open` + `@open-change`) controls it; left out, it keeps its own state from `default-open`. On a
 * phone the same entries open in an action Bottom Sheet. `aria-label` names the menu; `class` and `data-*` reach the
 * surface.
 */
export const Menu = defineComponent({
  name: "Menu",
  inheritAttrs: false,
  props: {
    /** The actions: items, `{ type: "separator" }` and `{ type: "group", label, items }`. Without it, compose the default slot. */
    items: { type: Array as PropType<MenuEntry[]> },
    /** Which edge of the trigger the menu lines up with: `start` (default) or `end`. */
    align: { type: String as PropType<"start" | "end">, default: "start" },
    /** Controlled open state; leave it out for an uncontrolled menu. */
    open: { type: Boolean, default: undefined },
    /** Initial state when uncontrolled. */
    defaultOpen: { type: Boolean, default: false },
  },
  emits: {
    /** The chosen item (after the item's own `onSelect`). */
    select: (item: MenuItemData) => Boolean(item),
    /** `true` when the trigger opens the menu, `false` when it closes (choice, Escape, Tab, outside press). */
    openChange: (open: boolean) => typeof open === "boolean",
    "update:open": (open: boolean) => typeof open === "boolean",
  },
  slots: Object as SlotsType<{ trigger?: () => VNodeChild; default?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    const own = ref(props.defaultOpen);
    const isOpen = () => (props.open !== undefined ? props.open : own.value);
    // onOpenChange on every request, as React's (a repeated value too).
    const setOpen = (next: boolean) => {
      if (props.open === undefined) own.value = next;
      emit("openChange", next);
      emit("update:open", next);
    };
    const baseId = menuIdFrom(useId());
    const menuId = `zen-menu-${baseId}`;
    const trigger = shallowRef<HTMLElement | null>(null);
    // A component whose root wraps its button (AppShellAction, an Advanced Chip) is reached through that button, as React's
    // forwarded ref is: focus returns there and the menu lines up with it.
    const setTrigger = (el: unknown) => {
      const root = resolveElement(el);
      trigger.value = root && !root.matches(FOCUSABLE) ? root.querySelector<HTMLElement>(FOCUSABLE) ?? root : root;
    };
    const surface = shallowRef<HTMLElement | null>(null);
    const list = shallowRef<HTMLElement | null>(null);
    const sheetList = shallowRef<HTMLElement | null>(null);
    /** Where focus goes when the menu opens: the first / last item (keyboard) or the menu itself (pointer). */
    let focusOnOpen: "first" | "last" | "menu" = "menu";
    /** Set when a press outside closes the menu: focus then stays where the user clicked. */
    let closedOutside = false;
    const typeahead: MenuTypeahead = { text: "" };

    // A phone: the entries open in an action Bottom Sheet (its modal focus, Escape, scrim and focus return), not the popover.
    const asSheet = usePhoneSheet(trigger, isOpen);
    /** The sheet opened from the keyboard starts on its first or last item (as the popover does), else on the sheet. */
    const sheetStart = ref<"first" | "last" | null>(null);
    const sheetTitle = ref("");
    const popoverOpen = () => isOpen() && !asSheet.value;
    const placement = shallowRef<MenuPlacement>({ side: "bottom" });
    // Closing keeps the surface for its Fast exit fade (popover.css), inert so it takes no clicks or focus meanwhile.
    const presence = usePresence(popoverOpen, 120);
    // One popover at a time: opening this menu closes another object's popover or menu, and the other way round.
    useExclusivePopover(isOpen, () => setOpen(false), surface, trigger);
    // Light dismiss: a press outside the menu and its trigger closes it (the trigger toggles on its own click). The sheet
    // has its own: the scrim, Escape and drag-down.
    const isOutside = useDismissableLayer(popoverOpen, () => [surface.value, trigger.value]);

    let stopPlacement: (() => void) | undefined;
    let stopDismiss: (() => void) | undefined;
    onMounted(() => {
      watch([isOpen, asSheet, () => attrs["aria-label"]], ([open, sheet, ariaLabel]) => {
        if (open && sheet && !ariaLabel) sheetTitle.value = menuTriggerName(trigger.value);
      }, { immediate: true, flush: "post" });
      // Placement: the core's watchMenuPlacement while the popover is open.
      watch([popoverOpen, () => surface.value, () => props.align], ([open, element, align]) => {
        stopPlacement?.();
        stopPlacement = undefined;
        if (!open || !element) return;
        stopPlacement = watchMenuPlacement(element, () => trigger.value, align, (next) => {
          if (!sameMenuPlacement(placement.value, next)) placement.value = next;
        });
      }, { immediate: true, flush: "post" });
      // Opening moves focus into the menu; closing while focus was inside gives it back to the trigger.
      watch(popoverOpen, (open, wasOpen) => {
        if (open) {
          closedOutside = false;
          const options = enabledMenuItems(list.value);
          const target = focusOnOpen === "first" ? options[0] : focusOnOpen === "last" ? options[options.length - 1] : undefined;
          focusOnOpen = "menu";
          // preventScroll: the surface is measured and placed in this same flush, so it may not sit at its final spot yet.
          (target ?? list.value)?.focus({ preventScroll: true });
          return;
        }
        if (!wasOpen) return;
        const active = document.activeElement;
        if (!closedOutside && (!active || active === document.body)) trigger.value?.focus({ preventScroll: true });
      }, { immediate: true, flush: "post" });
      watch(popoverOpen, (open) => {
        stopDismiss?.();
        stopDismiss = undefined;
        if (!open) return;
        const onPointerDown = (event: PointerEvent) => {
          if (!isOutside(event.target as Node | null)) return;
          closedOutside = true;
          setOpen(false);
        };
        document.addEventListener("pointerdown", onPointerDown, true);
        stopDismiss = () => document.removeEventListener("pointerdown", onPointerDown, true);
      }, { immediate: true, flush: "post" });
    });
    onBeforeUnmount(() => {
      stopPlacement?.();
      stopDismiss?.();
      window.clearTimeout(typeahead.timer);
    });

    const close = (restoreFocus: boolean) => {
      setOpen(false);
      if (restoreFocus) trigger.value?.focus({ preventScroll: true });
    };

    const choose = (item: MenuItemData) => {
      item.onSelect?.();
      emit("select", item);
      setOpen(false);
      // Back to the trigger, unless the action already moved focus somewhere else (an inline editor, a dialog). The sheet
      // gives it back as it closes.
      const active = document.activeElement;
      if (!active || active === document.body || list.value?.contains(active) || sheetList.value?.contains(active)) trigger.value?.focus({ preventScroll: true });
    };

    const focusItem = (options: HTMLButtonElement[], index: number) => options[index]?.focus();

    const onListKeydown = (event: KeyboardEvent) => {
      // In the sheet, Escape and Tab belong to the modal (it closes, Tab stays inside); the arrows and typing still move.
      if (asSheet.value && (event.key === "Escape" || event.key === "Tab")) return;
      const options = enabledMenuItems(asSheet.value ? sheetList.value : list.value);
      const current = options.indexOf(document.activeElement as HTMLButtonElement);
      const target = menuKeyTarget(event.key, current, options.length);
      if (target !== null) {
        event.preventDefault();
        focusItem(options, target);
        return;
      }
      switch (event.key) {
        case "Escape":
          // Only the menu closes: a Dialog or Side Panel around the trigger stays open.
          event.preventDefault();
          event.stopPropagation();
          close(true);
          return;
        case "Tab":
          // Close, and let Tab carry on from the trigger (the menu itself is portalled to the end of the page).
          close(true);
          return;
        default:
          if (isMenuTypeaheadKey(event)) {
            const index = menuTypeaheadIndex(typeahead, event.key, options, current);
            if (index >= 0) focusItem(options, index);
          }
      }
    };

    // Focus follows the mouse, so the keyboard continues from the hovered item and only one row is highlighted.
    const onListPointermove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const option = (event.target as Element).closest<HTMLButtonElement>(MENU_ITEM);
      if (option && !option.disabled && document.activeElement !== option) option.focus({ preventScroll: true });
    };

    // Focus leaving for another element (screen-reader navigation, a click into an iframe) closes the menu.
    const onListFocusout = (event: FocusEvent) => {
      const next = event.relatedTarget as Node | null;
      if (next && !surface.value?.contains(next) && !trigger.value?.contains(next)) setOpen(false);
    };

    const onTriggerClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (isOpen()) { setOpen(false); return; }
      // Enter / Space fire a click with detail 0: open on the first item. A pointer opens on the menu itself.
      focusOnOpen = event.detail === 0 ? "first" : "menu";
      sheetStart.value = event.detail === 0 ? "first" : null;
      setOpen(true);
    };
    const onTriggerKeydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const where = event.key === "ArrowDown" ? "first" : "last";
        if (isOpen()) { const options = enabledMenuItems(asSheet.value ? sheetList.value : list.value); focusItem(options, where === "first" ? 0 : options.length - 1); return; }
        focusOnOpen = where;
        sheetStart.value = where;
        setOpen(true);
      } else if (event.key === "Escape" && isOpen()) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      }
    };

    const renderEntries = (entries: MenuEntry[]): VNode[] => entries.map((entry, index) => {
      if (entry.type === "separator") return h(MenuSeparator, { key: entry.id ?? `separator-${index}` });
      if (entry.type === "group") return h(MenuGroup, { key: entry.id ?? `group-${index}`, label: entry.label }, () => renderEntries(entry.items));
      const { type: _type, icon, caption, ...item } = entry;
      const parts: { icon?: () => VNodeChild; caption?: () => VNodeChild } = {};
      if (icon !== undefined && typeof icon !== "string") parts.icon = () => icon;
      if (isVNode(caption)) parts.caption = () => caption;
      return h(MenuItem, { key: item.id, ...item, icon: typeof icon === "string" ? icon : undefined, caption: isVNode(caption) ? undefined : caption }, parts);
    });

    return () => {
      const open = isOpen();
      const sheet = asSheet.value;
      const ariaLabel = attrs["aria-label"] as string | undefined;
      const triggerNode = firstVNode(slots.trigger?.());
      const triggerId = (triggerNode?.props?.id as string | undefined) ?? `zen-menu-trigger-${baseId}`;
      const triggerElement = triggerNode
        ? cloneVNode(triggerNode, {
          ref: setTrigger,
          id: triggerId,
          // A phone's sheet is a dialog (as SelectField's), so the trigger says so and controls no menu element.
          "aria-haspopup": sheet ? "dialog" : "menu",
          "aria-expanded": open ? "true" : "false",
          "aria-controls": open && !sheet ? menuId : undefined,
          onClick: onTriggerClick,
          onKeydown: onTriggerKeydown,
        }, true)
        : slots.trigger?.();
      const entries = () => (props.items ? renderEntries(props.items) : slots.default?.());
      // Inside a device frame (`[data-zen-overlay-root]`, e.g. a phone preview) the menu opens in that frame: it scales
      // with the frame and stays on its screen. Elsewhere it goes to the page's overlay portal.
      const mounted = presence.value.mounted;
      const overlayRoot = mounted ? trigger.value?.closest<HTMLElement>("[data-zen-overlay-root]") ?? null : null;
      const closing = presence.value.phase === "closing";
      const surfaceNode = mounted
        ? h("div", {
          ...dataAttrs(attrs),
          ref: surface,
          class: ["zen-popover", "zen-menu", attrs.class],
          style: menuStyle(placement.value.style),
          "data-side": placement.value.side,
          "data-state": closing ? "closing" : undefined,
          inert: closing || undefined,
        }, [
          h("div", {
            ref: list,
            id: menuId,
            role: "menu",
            tabindex: -1,
            "aria-label": ariaLabel,
            "aria-labelledby": ariaLabel ? undefined : triggerId,
            class: "zen-popover__items zen-menu__list",
            onKeydown: onListKeydown,
            onPointermove: onListPointermove,
            onFocusout: onListFocusout,
          }, [h(MenuScope, { value: { choose } }, entries)]),
        ])
        : null;
      // The sheet: the same entries as Sheet-Actions rows (the `sheet` context), titled like the menu.
      const enabledIds = props.items && sheetStart.value ? flatMenuItems<MenuItemData>(props.items).filter((item) => !item.disabled).map((item) => item.id) : [];
      const autoFocusId = sheetStart.value === "first" ? enabledIds[0] : sheetStart.value === "last" ? enabledIds[enabledIds.length - 1] : undefined;
      const sheetNode = sheet
        // zen-allow-sheet-items: Menu draws its own Sheet-Actions rows (groups, separators, captions) in the Items slot.
        ? h(BottomSheet, {
          ...dataAttrs(attrs),
          type: "action",
          open,
          onOpenChange: (next: boolean) => { if (!next) setOpen(false); },
          title: ariaLabel ?? (sheetTitle.value || t.value.moreActions),
          class: ["zen-menu-sheet", attrs.class],
        }, {
          default: () => h("ul", { ref: sheetList, id: menuId, class: "zen-bottom-sheet__items", role: "list", onKeydown: onListKeydown, onPointermove: onListPointermove }, [
            h(MenuScope, { value: { choose, sheet: true, autoFocusId } }, entries),
          ]),
        })
        : null;
      return [
        triggerElement,
        sheetNode,
        surfaceNode ? (overlayRoot ? h(Teleport, { to: overlayRoot }, [surfaceNode]) : h(ZenPortal, null, () => [surfaceNode])) : null,
      ];
    };
  },
});

/**
 * One action row (role menuitem) on the Popover/Item primitive, React: MenuItem. Use it inside `<Menu>` when you compose
 * the default slot. `icon` takes an icon name or the `icon` slot, `caption` text or the `caption` slot. Choosing it emits
 * `select`; inside a Menu the menu's `select` follows and the menu closes. Only `class` and `data-*` reach the row.
 */
export const MenuItem = defineComponent({
  name: "MenuItem",
  inheritAttrs: false,
  props: {
    /** Stable id, handed back with the Menu's `select`. Default: the label. */
    id: { type: String },
    /** The action, verb first (“Duplicate”, “Move to…”). One line: a long label ends in “…”. */
    label: { type: String, required: true },
    /** Leading icon by name (drawn at 20px); the `icon` slot takes any content. */
    icon: { type: String as PropType<IconName> },
    /** A second line with a short consequence; the `caption` slot takes any content. */
    caption: { type: [String, Number] },
    /** Keyboard shortcut shown on the right (“⌘D”). Display only. */
    shortcut: { type: String },
    /** Destructive action (Delete, Remove): Content/Negative text. */
    danger: { type: Boolean, default: false },
    /** Not available right now: dimmed and skipped by the arrow keys. */
    disabled: { type: Boolean, default: false },
  },
  emits: { select: () => true },
  slots: Object as SlotsType<{ icon?: () => VNodeChild; caption?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const menuContext = useMenuContext();
    return () => {
      const menu = menuContext();
      const choose = () => (menu
        ? menu.choose({ id: props.id ?? props.label, label: props.label, icon: props.icon, caption: props.caption, shortcut: props.shortcut, danger: props.danger, disabled: props.disabled, onSelect: () => emit("select") })
        : emit("select"));
      const iconSlot = slotContent(slots.icon);
      const captionSlot = slotContent(slots.caption);
      if (menu?.sheet) {
        // A phone's sheet: a Sheet-Actions row (24px icon, the caption as Subtext); the shortcut is left out.
        return h("li", [
          h(SheetActionRow, {
            ...dataAttrs(attrs),
            class: ["zen-menu__item", attrs.class],
            label: props.label,
            caption: captionSlot === undefined ? props.caption : undefined,
            destructive: props.danger,
            disabled: props.disabled,
            "data-autofocus": menu.autoFocusId !== undefined && menu.autoFocusId === (props.id ?? props.label) ? "" : undefined,
            onClick: choose,
          }, {
            icon: () => iconSlot ?? iconPart(undefined, props.icon),
            ...(captionSlot === undefined ? null : { caption: () => captionSlot }),
          }),
        ]);
      }
      const leading = iconSlot ?? (props.icon === undefined ? undefined : h(Icon, { name: props.icon, size: "base", decorative: true }));
      return h(PopoverItem, {
        ...dataAttrs(attrs),
        itemRole: "menuitem",
        tabindex: -1,
        class: ["zen-menu__item", attrs.class],
        "data-danger": props.danger ? "true" : undefined,
        label: props.label,
        caption: captionSlot === undefined ? props.caption : undefined,
        disabled: props.disabled,
        onSelect: choose,
      }, {
        ...(leading === undefined ? null : { leading: () => leading }),
        ...(captionSlot === undefined ? null : { caption: () => captionSlot }),
        ...(props.shortcut ? { trailing: () => h("span", { class: `zen-menu__shortcut ${typographyStyles["Body/Small/Regular"]}` }, [props.shortcut]) } : null),
      });
    };
  },
});

/** A Divider between groups of items (role separator), React: MenuSeparator. Only `class` and `data-*` reach the line. */
export const MenuSeparator = defineComponent({
  name: "MenuSeparator",
  inheritAttrs: false,
  setup(_props, { attrs }) {
    const menuContext = useMenuContext();
    return () => {
      const line = h(Divider, { ...dataAttrs(attrs), class: ["zen-menu__separator", attrs.class] });
      return menuContext()?.sheet ? h("li", [line]) : line;
    };
  },
});

/**
 * Items under a label (Figma .Primitives/Popover/Label), React: MenuGroup: role group, named by the label through
 * aria-labelledby (APG menu). The label is a plain element, never a heading. Only `class` and `data-*` reach the group.
 */
export const MenuGroup = defineComponent({
  name: "MenuGroup",
  inheritAttrs: false,
  props: {
    /** Small label above the items (“Share”, “Move to”); it names the group for screen readers. */
    label: { type: String, required: true },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const labelId = `zen-menu-group-${menuIdFrom(useId())}`;
    const menuContext = useMenuContext();
    return () => {
      if (menuContext()?.sheet) {
        // A phone's sheet: the label over its own list of rows, named by it.
        return h("li", [
          h("div", { ...dataAttrs(attrs), role: "group", "aria-labelledby": labelId, class: ["zen-menu__group", attrs.class] }, [
            h("div", { id: labelId, class: `zen-bottom-sheet__label ${typographyStyles["Body/Small/Medium"]}` }, [props.label]),
            h("ul", { class: "zen-bottom-sheet__group", role: "list" }, [slots.default?.()]),
          ]),
        ]);
      }
      return h("div", { ...dataAttrs(attrs), role: "group", "aria-labelledby": labelId, class: ["zen-menu__group", attrs.class] }, [
        h("div", { id: labelId, class: `zen-popover__label ${typographyStyles["Body/Small/Medium"]}` }, [props.label]),
        slots.default?.(),
      ]);
    };
  },
});
