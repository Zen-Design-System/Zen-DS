import {
  Comment, camelize, defineComponent, Fragment, getCurrentInstance, h, inject, isVNode, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch,
  type Component, type InjectionKey, type PropType, type SlotsType, type VNode, type VNodeChild,
} from "vue";
import {
  dataAttributes, restoreSidebarFlyoutFocus, sidebarAncestorsOf, sidebarCollapseControl, sidebarCollapseHandlers, sidebarCurrentWorkspace, sidebarDefaultExpanded,
  sidebarFlyoutOpener, sidebarFooterButtonOf, sidebarFooterNameOf, sidebarItemModel, sidebarOpenPath, sidebarRailTooltipPosition, sidebarRootAttributes, sidebarState,
  sidebarToggleOpen, sidebarWorkspaceOpensOn, startSidebarFlyoutDismiss, startSidebarRailTooltipDismiss, typographyStyles, TOOLTIP_HOVER_DELAY,
  type HeadingLevel, type IconName, type SidebarBackground, type SidebarDensity, type SidebarItemState, type SidebarItemTheme, type SidebarRailBackground,
  type SidebarTheme, type SidebarVariant,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { useDismissableLayer } from "../../_shared/layers";
import { notificationDot } from "../../_shared/notification-dot";
import { useSidebarShell } from "../../_shared/sidebar-shell";
import { hasContent, slotContent } from "../../_shared/slots";
import { useIconTooltip } from "../../_shared/tooltip";
import { BadgeCounter } from "../Badge/Badge";
import { IconButton } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { Popover } from "../Popover/Popover";
import { usePortalContainer, ZenPortal } from "../Portal/Portal";
import { Heading } from "../Text/Text";
import { TooltipSurface } from "../Tooltip/TooltipSurface";

export {
  sidebarRailBackgrounds, sidebarThemes,
  type SidebarBackground, type SidebarItemState, type SidebarItemTheme, type SidebarRailBackground, type SidebarTheme, type SidebarVariant,
} from "@zen-ds/core";

/**
 * One navigation row (React: SidebarItem). `label` is text; `icon` an icon name or a vnode (an Avatar in the workspace
 * rail); `counter` and `trailingAction` text or a vnode. `id` names the row for `selected-id` and `@item-click`.
 */
export type SidebarItem = {
  /** Unique among the Sidebar's rows: `selectedId` and `itemClick` name the row by it. */
  id: string;
  /** Figma Label: one or two words. The collapsed rail shows it as the row's tooltip and name. */
  label: string;
  /** Leading icon: an icon name (drawn at 20px) or a vnode. */
  icon?: IconName | VNode;
  /** Same as `selected` (`selected` wins when both are set). */
  active?: boolean;
  /** The current row (Figma Select=Yes, aria-current). The Sidebar's `selectedId` wins over it; a selected child opens
   *  its parent group. */
  selected?: boolean;
  /** Figma State=Disabled: not focusable, never a link. */
  disabled?: boolean;
  /** Deterministic Figma State for matrices; real hover and focus apply natively. `disabled` wins. */
  state?: SidebarItemState;
  /** Figma Menu-Item Theme: `neutral` (default) or `accent`. */
  theme?: SidebarItemTheme;
  /** Figma Dropdown: a chevron after the label, and the row toggles its group open. Rows with `children` show it anyway. */
  dropdown?: boolean;
  /** Figma Counter (a Small Neutral Subtle BadgeCounter). The collapsed rail shows a non-zero count as the Notification-Dot
   *  and in the row's name ("Approvals, 3"). */
  counter?: string | number | VNode;
  /** Figma Primitives/Notification-Dot on the icon. */
  notificationDot?: boolean;
  /** Figma Trailing-Slot: content after the label (an icon, a shortcut). Not a control: the row is the button or link. */
  trailingAction?: string | number | VNode;
  children?: SidebarItem[];
  /** Destination: the row renders as a link (`<a href>`, or the Sidebar's `link-as`) and still emits `item-click`. */
  href?: string;
};

export type SidebarSection = {
  label?: string;
  /** Section-title action: a Button/Icon-Flat Small (`<IconButton appearance="flat" level="primary" size="sm" …>`). */
  action?: string | VNode;
  items: SidebarItem[];
};

type OpenItems = Record<string, boolean>;
type SetOpenItems = (update: (current: OpenItems) => OpenItems) => void;
type ItemClick = (item: SidebarItem) => void;

/** Sidebar-level navigation settings (`selectedId`, `linkAs`), shared with the rows of the panel and its flyout. */
type SidebarNav = { selectedId?: string; linkAs?: string | Component };
const navKey: InjectionKey<() => SidebarNav> = Symbol("zen-sidebar-nav");
/** Row state of the panel (or the flyout) that slot rows share: the rail, the open groups and the owner's handler. */
type SidebarRowsState = { collapsed: boolean; openItems: OpenItems; setOpenItems: SetOpenItems; onItemClick?: ItemClick };
const rowsKey: InjectionKey<() => SidebarRowsState | null> = Symbol("zen-sidebar-rows");

const px = (value: number) => `${value}px`;

/**
 * Collapsed rail label (React: useRailTooltip): a TooltipSurface teleported into the Zen portal with fixed positioning,
 * so the sidebar surface's overflow clipping cannot cut it off. Hover shows it after TOOLTIP_HOVER_DELAY (1s, as every
 * icon tooltip), keyboard focus (focus-visible) at once; Escape, a press or a scroll dismisses it.
 */
function useRailTooltip(enabled: () => boolean, delay = TOOLTIP_HOVER_DELAY) {
  const position = shallowRef<{ top: number; left: number; label?: string } | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  // The tooltip renders in the portal container: placed in that layer's own px (it differs inside a scaled frame).
  const portal = usePortalContainer();
  const clear = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
  const hide = () => { clear(); position.value = null; };
  const show = (target: HTMLElement, wait: number, label?: string) => {
    clear();
    const place = () => { position.value = { ...sidebarRailTooltipPosition(target, portal.value), label }; };
    if (wait <= 0) place(); else timer = setTimeout(place, wait);
  };
  onBeforeUnmount(clear);
  watch(enabled, (on) => { if (!on) hide(); });
  watch(position, (now, _was, onCleanup) => { if (now) onCleanup(startSidebarRailTooltipDismiss(hide)); });
  const triggerProps = (): Record<string, (event: Event) => void> => (enabled() ? {
    onPointerenter: (event) => { if ((event as PointerEvent).pointerType !== "touch") show(event.currentTarget as HTMLElement, delay); },
    onPointerleave: hide,
    onPointerdown: hide,
    onFocus: (event) => { const target = event.currentTarget as HTMLElement; if (target.matches(":focus-visible")) show(target, 0); },
    onBlur: hide,
  } : {});
  return { position: () => (enabled() ? position.value : null), triggerProps, show, hide };
}

/**
 * Collapsed rail footer (React: useRailFooterTooltip): the footer's buttons are the app's own markup, so their rail
 * label is delegated from the footer. The label span stays in the accessibility tree (visually hidden in sidebar.css),
 * so each button keeps its name; the label shows it after 1s of hover and at once on keyboard focus.
 */
function useRailFooterTooltip(enabled: () => boolean) {
  const tooltip = useRailTooltip(enabled);
  let current: HTMLElement | null = null;
  const footerProps = (): Record<string, (event: Event) => void> => (enabled() ? {
    onPointerover: (event) => {
      const button = sidebarFooterButtonOf(event.target);
      if ((event as PointerEvent).pointerType === "touch" || !button || button === current) return;
      current = button;
      const name = sidebarFooterNameOf(button);
      if (name) tooltip.show(button, TOOLTIP_HOVER_DELAY, name);
    },
    onPointerout: (event) => {
      const button = sidebarFooterButtonOf(event.target);
      const related = (event as PointerEvent).relatedTarget;
      if (!button || (related instanceof Node && button.contains(related))) return;
      current = null;
      tooltip.hide();
    },
    onPointerdown: tooltip.hide,
    // React's onFocus and onBlur bubble: focusin and focusout here.
    onFocusin: (event) => {
      const button = sidebarFooterButtonOf(event.target);
      const name = button?.matches(":focus-visible") ? sidebarFooterNameOf(button) : "";
      if (button && name) tooltip.show(button, 0, name);
    },
    onFocusout: tooltip.hide,
  } : {});
  return { position: tooltip.position, footerProps };
}

/** A rail label in the Zen portal (aria-hidden: the row already carries its name). */
const railLabel = (position: { top: number; left: number }, label: VNodeChild) => h(ZenPortal, null, {
  default: () => [h(TooltipSurface, { "aria-hidden": "true", class: "zen-sidebar__rail-tooltip", style: { top: px(position.top), left: px(position.left) } }, { default: () => [label] })],
});

/** One row and its nested rows (React: SidebarItemView): a button, or a link with `href`. */
const SidebarItemRow = defineComponent({
  name: "SidebarItemRow",
  props: {
    item: { type: Object as PropType<SidebarItem>, required: true },
    depth: { type: Number, default: 0 },
    collapsed: { type: Boolean, default: false },
    openItems: { type: Object as PropType<OpenItems>, required: true },
    setOpenItems: { type: Function as PropType<SetOpenItems>, required: true },
    onItemClick: { type: Function as PropType<ItemClick> },
  },
  setup(props) {
    const nav = inject(navKey, (): SidebarNav => ({}));
    const tooltip = useRailTooltip(() => props.collapsed && !props.item.disabled);
    return (): VNode => {
      const { item, depth, collapsed, openItems, setOpenItems, onItemClick } = props;
      const { selectedId, linkAs } = nav();
      const isOpen = openItems[item.id] ?? sidebarDefaultExpanded(item, selectedId);
      const row = sidebarItemModel(item, { depth, collapsed, isOpen, selectedId });
      const counter = item.counter;
      const content = [
        item.icon ? h("span", { class: "zen-sidebar__item-icon" }, [iconPart(undefined, item.icon as IconName, { size: "base" }), row.dot ? notificationDot({ class: "zen-sidebar__notification-dot" }) : null]) : null,
        h("span", { class: "zen-sidebar__item-label" }, item.label),
        counter !== undefined
          // Text or a number is the counter's value (and its name); a vnode (the `counter` slot) its content.
          ? typeof counter === "string" || typeof counter === "number"
            ? h(BadgeCounter, { class: "zen-sidebar__counter", size: "small", theme: "neutral", background: "subtle", value: counter })
            : h(BadgeCounter, { class: "zen-sidebar__counter", size: "small", theme: "neutral", background: "subtle" }, { default: () => [counter] })
          : null,
        row.dot && !item.icon ? notificationDot({ class: "zen-sidebar__notification-dot zen-sidebar__notification-dot--row" }) : null,
        row.toggles ? h("span", { class: "zen-sidebar__item-dropdown", "data-open": isOpen, "aria-hidden": "true" }, [h(Icon, { name: "icon-chevron-down-01-line", size: "base" })]) : null,
        item.trailingAction ? h("span", { class: "zen-sidebar__trailing-action" }, [item.trailingAction]) : null,
      ];
      const rowProps = {
        class: "zen-sidebar__item",
        ...row.attributes,
        onClick: () => {
          if (row.toggles) setOpenItems((current) => sidebarToggleOpen(current, item.id, isOpen));
          onItemClick?.(item);
        },
        ...tooltip.triggerProps(),
      };
      const tag = row.isLink ? (linkAs ?? "a") : "button";
      const position = tooltip.position();
      return h("div", { ...dataAttributes(item), class: "zen-sidebar__item-group", "data-level": row.level }, [
        typeof tag === "string" ? h(tag, rowProps, content) : h(tag, rowProps, { default: () => content }),
        position ? railLabel(position, item.label) : null,
        row.hasChildren && isOpen && !collapsed
          ? h("div", { class: "zen-sidebar__sub-menu" }, item.children!.map((child) => h(SidebarItemRow, { key: child.id, item: child, depth: depth + 1, collapsed, openItems, setOpenItems, onItemClick })))
          : null,
      ]);
    };
  },
});

/** The props a SidebarMenuItem vnode was written with, camelCase (templates write kebab-case); `<X selected>` is true. */
function vnodeProps(node: VNode): Record<string, unknown> {
  return Object.fromEntries(Object.entries(node.props ?? {}).map(([key, value]) => [key.startsWith("data-") || key.startsWith("aria-") ? key : camelize(key), value === "" ? true : value]));
}

type MenuItemSlots = { default?: () => VNodeChild; icon?: () => VNodeChild; counter?: () => VNodeChild; trailingAction?: () => VNodeChild };

/** A row's fields from a SidebarMenuItem's props and slots; its nested rows are read the same way (React: menuItemOf). */
function menuItemOf(props: Record<string, unknown>, slots: MenuItemSlots | null | undefined): SidebarItem {
  const { key: _key, ref: _ref, class: _class, style: _style, ...fields } = props;
  const item = { ...fields } as SidebarItem & Record<string, unknown>;
  const icon = slotContent(slots?.icon);
  const counter = slotContent(slots?.counter);
  const trailing = slotContent(slots?.trailingAction);
  if (icon) item.icon = icon as VNode;
  if (counter) item.counter = counter as VNode;
  if (trailing) item.trailingAction = trailing as VNode;
  const nested = menuItemsOf(slots?.default?.());
  if (nested.length) item.children = nested;
  return item;
}

/** The SidebarMenuItem vnodes of a slot, in order (fragments opened, SidebarMenuSections opened when `deep`). */
function menuItemVNodes(nodes: VNodeChild, deep: boolean): VNode[] {
  const out: VNode[] = [];
  const walk = (node: VNodeChild) => {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!isVNode(node)) return;
    if (node.type === Fragment) { walk(node.children as VNodeChild); return; }
    if (node.type === SidebarMenuItem) out.push(node);
    else if (deep && node.type === SidebarMenuSection) walk((node.children as { default?: () => VNodeChild } | null)?.default?.());
  };
  walk(nodes);
  return out;
}

const menuItemsOf = (nodes: VNodeChild) => menuItemVNodes(nodes, false).map((node) => menuItemOf(vnodeProps(node), node.children as MenuItemSlots));
/** Every SidebarMenuItem of a slot (in a SidebarMenuSection too), for the groups `selectedId` opens. */
const slotMenuItems = (nodes: VNodeChild) => menuItemVNodes(nodes, true).map((node) => menuItemOf(vnodeProps(node), node.children as MenuItemSlots));

/** A slot's nodes in order, fragments opened and comments (a `v-if` left out) dropped. */
function flatSlot(nodes: VNodeChild): VNodeChild[] {
  if (Array.isArray(nodes)) return nodes.flatMap(flatSlot);
  if (isVNode(nodes) && nodes.type === Fragment) return flatSlot(nodes.children as VNodeChild);
  if (isVNode(nodes) && nodes.type === Comment) return [];
  if (nodes === null || nodes === undefined || typeof nodes === "boolean") return [];
  return [nodes];
}

/** Consecutive SidebarMenuItem rows of a slot go into one list (`wrap`); anything else stays where it is. */
function slotBlocks(nodes: VNodeChild, wrap: (rows: VNode[], key: string) => VNode): VNodeChild[] {
  const blocks: VNodeChild[] = [];
  let rows: VNode[] = [];
  const close = () => { if (rows.length) blocks.push(wrap(rows, `rows-${blocks.length}`)); rows = []; };
  for (const node of flatSlot(nodes)) {
    if (isVNode(node) && node.type === SidebarMenuItem) rows.push(node);
    else { close(); blocks.push(node); }
  }
  close();
  return blocks;
}

/** Section labels use the same Menu-Item primitive as navigation rows in Figma: 32px high, Body/Small/Regular, no leading
 *  icon, and an optional action slot. */
const sectionTitle = (label: string, action: VNodeChild) => h("div", { class: "zen-sidebar__item zen-sidebar__section-item", role: "presentation" }, [
  h("span", { class: "zen-sidebar__item-label" }, label),
  hasContent(action) ? h("span", { class: "zen-sidebar__section-action" }, [action]) : null,
]);

type RowsArgs = { collapsed: boolean; openItems: OpenItems; setOpenItems: SetOpenItems; onItemClick?: ItemClick };
const itemRow = (item: SidebarItem, { collapsed, openItems, setOpenItems, onItemClick }: RowsArgs) =>
  h(SidebarItemRow, { key: item.id, item, depth: 0, collapsed, openItems, setOpenItems, onItemClick });

/** The sections, then the Body-Content slot's rows and other content (React: ItemList). */
function itemList(sections: SidebarSection[], children: VNodeChild, rows: RowsArgs): VNode {
  return h("div", { class: "zen-sidebar__items" }, [
    ...sections.map((section, index) => h("section", { class: "zen-sidebar__section", key: `${section.label ?? "section"}-${index}` }, [
      section.label ? sectionTitle(section.label, section.action) : null,
      h("div", { class: "zen-sidebar__section-items" }, section.items.map((item) => itemRow(item, rows))),
    ])),
    ...slotBlocks(children, (list, key) => h("section", { class: "zen-sidebar__section", key }, [h("div", { class: "zen-sidebar__section-items" }, list)])),
  ]);
}

/** The header's collapse control (Figma Basic/Small-Density), with its name as a tooltip (1s hover, at once on focus). */
const SidebarCollapseButton = defineComponent({
  name: "SidebarCollapseButton",
  props: {
    collapsed: { type: Boolean, default: false },
    onCollapsedChange: { type: Function as PropType<(collapsed: boolean) => void>, required: true },
  },
  setup(props) {
    const t = useZenLabels();
    const tip = useIconTooltip(() => sidebarCollapseControl(props.collapsed, t.value).label, { placement: "bottom" });
    return () => {
      const control = sidebarCollapseControl(props.collapsed, t.value);
      return [
        h("button", tip.bind({ class: "zen-sidebar__collapse", type: "button", "aria-label": control.label, "aria-expanded": !props.collapsed, onClick: () => props.onCollapsedChange(!props.collapsed) }), [
          h(Icon, { name: control.icon, size: "base", decorative: true }),
        ]),
        tip.tooltip(),
      ];
    };
  },
});

type BrandSlots = { logo?: VNodeChild; logoCollapsed?: VNodeChild; productName?: VNodeChild };

/** Header built from the logo slots plus the collapse control. No product branding by default: apps pass their own. */
const defaultBrand = ({ logo, logoCollapsed, productName }: BrandSlots, collapsed: boolean, onCollapsedChange?: (collapsed: boolean) => void) =>
  h("div", { class: "zen-sidebar__default-brand", "data-collapsed": collapsed ? "true" : "false" }, [
    logo ? h("span", { class: "zen-sidebar__default-brand-expanded" }, [logo]) : null,
    logoCollapsed ? h("span", { class: "zen-sidebar__default-brand-collapsed" }, [logoCollapsed]) : null,
    productName ? h("span", { class: "zen-sidebar__default-brand-product" }, [productName]) : null,
    onCollapsedChange ? h(SidebarCollapseButton, { collapsed, onCollapsedChange }) : null,
  ]);

/** Figma Workspace Child-Header (4233:5950): the active workspace name (Heading/4) + chevron opens a Popover to switch
 *  workspace; an optional action (settings) sits on the right. */
const WorkspaceHeader = defineComponent({
  name: "WorkspaceHeader",
  props: {
    items: { type: Array as PropType<SidebarItem[]>, required: true },
    onSelect: { type: Function as PropType<ItemClick> },
    action: { type: null as unknown as PropType<VNodeChild>, default: undefined },
  },
  setup(props) {
    const t = useZenLabels();
    const open = ref(false);
    const anchor = shallowRef<HTMLButtonElement | null>(null);
    return () => {
      const current = sidebarCurrentWorkspace(props.items);
      return h("div", { class: "zen-sidebar__workspace-title" }, [
        h("span", { class: "zen-sidebar__workspace-switcher" }, [
          h("button", {
            ref: anchor, type: "button", class: "zen-sidebar__workspace-trigger", "aria-haspopup": "listbox", "aria-expanded": open.value, disabled: props.items.length < 2,
            onClick: () => { open.value = !open.value; },
            // APG listbox button: Down / Up Arrow open the list as Enter and Space do; focus lands on the current workspace.
            onKeydown: (event: KeyboardEvent) => { if (sidebarWorkspaceOpensOn(event.key)) { event.preventDefault(); open.value = true; } },
          }, [
            h("span", { class: `zen-sidebar__workspace-name ${typographyStyles["Heading/4"]}` }, current?.label ?? t.value.workspace),
            h(Icon, { name: "icon-chevron-down-line", size: "base", decorative: true }),
          ]),
          // Portalled: the sidebar surface and app shells clip overflow, which cut the 220px list off at narrow widths; in
          // the page's overlay layer it stays whole and on top.
          h(ZenPortal, null, {
            default: () => [h(Popover, {
              class: "zen-sidebar__workspace-popover", open: open.value, onOpenChange: (next: boolean) => { open.value = next; }, anchorRef: anchor, autoFocus: true, label: t.value.switchWorkspace,
              items: props.items.map((item) => ({ id: item.id, label: item.label, selected: item.id === current?.id })),
              onSelect: (entry: { id: string }) => {
                const item = props.items.find((candidate) => candidate.id === entry.id);
                if (item) props.onSelect?.(item);
                open.value = false;
                anchor.value?.focus();
              },
            })],
          }),
        ]),
        hasContent(props.action) ? h("span", { class: "zen-sidebar__workspace-action" }, [props.action]) : null,
      ]);
    };
  },
});

/** Flyout surface for the Side-Bar/Sub panel, beside the sidebar's right edge (React: SidebarFlyout). */
const SidebarFlyout = defineComponent({
  name: "SidebarFlyout",
  props: {
    label: { type: String, required: true },
    onClose: { type: Function as PropType<(event: KeyboardEvent | PointerEvent) => void> },
    root: { type: Function as PropType<() => HTMLElement | null>, required: true },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    const isOutside = useDismissableLayer(() => Boolean(props.onClose), () => [props.root()]);
    const surface = shallowRef<HTMLElement | null>(null);
    // APG: closing the flyout (Escape, a pick inside it) gives focus back to what opened it, the rail item. The opener is
    // read as it first renders, before an autofocused field inside takes focus; before unmount it can still tell whether
    // focus was inside (a press outside that moved focus elsewhere keeps it there).
    const opener = sidebarFlyoutOpener();
    onBeforeUnmount(() => restoreSidebarFlyoutFocus(surface.value, opener));
    let stop: (() => void) | undefined;
    const sync = () => {
      stop?.();
      stop = props.onClose ? startSidebarFlyoutDismiss((event) => props.onClose?.(event), isOutside) : undefined;
    };
    onMounted(() => {
      sync();
      watch(() => props.onClose, sync);
    });
    onBeforeUnmount(() => { stop?.(); stop = undefined; });
    return () => h("div", { ref: surface, class: "zen-sidebar__submenu", role: "region", "aria-label": props.label }, [slots.default?.()]);
  },
});

const sidebarSlots = Object as SlotsType<{
  default?: () => VNodeChild; brand?: () => VNodeChild; logo?: () => VNodeChild; logoCollapsed?: () => VNodeChild; productName?: () => VNodeChild;
  search?: () => VNodeChild; searchCollapsed?: () => VNodeChild; footer?: () => VNodeChild; subHeader?: () => VNodeChild; workspaceBrand?: () => VNodeChild;
  workspaceFooter?: () => VNodeChild; workspaceAction?: () => VNodeChild; headerAction?: () => VNodeChild; subMenu?: () => VNodeChild;
}>;

/**
 * Figma Patterns/Sidebar (6040:67524), React: Sidebar. The Basic panel (header with the logo slots and the collapse
 * control, the Search slot, Body-Content: `sections` then the default slot's `<SidebarMenuItem>` rows and other content,
 * Footer-Content under a divider), the collapsed icon rail (Expand=No: names and counts in the rows' names, labels after
 * 1s of hover), Small-Density, and the Workspace variant (a rail of workspaces beside the panel, a switcher in its
 * header). Inside an AppShell the shell owns the rail unless the Sidebar has its own `@collapsed-change` (or
 * `v-model:collapsed`), and its drawer always shows the whole navigation. A `subMenu` slot opens the 260px flyout
 * beside it (`@sub-menu-close` on Escape or a press outside). Slots: `brand`, `logo`, `logo-collapsed`, `product-name`,
 * `search`, `search-collapsed`, `footer`, `sub-header`, `workspace-brand`, `workspace-footer`, `workspace-action`,
 * `header-action`, `sub-menu`. Only `class` and `data-*` reach the root `<nav>`; `aria-label` names it.
 *
 *   <Sidebar :sections="sections" :selected-id="route" v-model:collapsed="rail" @item-click="go" />
 */
export const Sidebar = defineComponent({
  name: "Sidebar",
  inheritAttrs: false,
  props: {
    variant: { type: String as PropType<SidebarVariant> },
    /** Figma Density: `small` is the Basic panel with 36px rows. Unset follows the AppShell (`pattern="grid"` draws small). */
    density: { type: String as PropType<SidebarDensity> },
    /** The icon rail (Figma Expand=No). Inside an AppShell it is where the rail starts, unless the Sidebar keeps it
     *  (`@collapsed-change` or `v-model:collapsed`). */
    collapsed: { type: Boolean, default: undefined },
    /** Called by the header's collapse control, which renders only with it (or `v-model:collapsed`). */
    onCollapsedChange: { type: Function as PropType<(collapsed: boolean) => void> },
    /** Small product label after the logo; the `product-name` slot takes any content. */
    productName: { type: [String, Number] },
    sections: { type: Array as PropType<SidebarSection[]>, default: () => [] },
    /** Id of the current page's row: it is selected (aria-current="page") and its parent groups open. */
    selectedId: { type: String },
    /** The component (or tag) that renders rows with an `href`, e.g. your router's link; it gets `href`, `class`,
     *  `onClick`, `aria-current` and the label. Default `a`. */
    linkAs: { type: [String, Object, Function] as PropType<string | Component> },
    /** The Sidebar's fill, matched to the page's Canvas. */
    background: { type: String as PropType<SidebarBackground>, default: "default" },
    /** A Pale divider on the inner edge (a Sidebar on a Canvas/Alt page, no shadow). */
    divider: { type: Boolean, default: false },
    /** Figma Shadow (Yes by default); false: Surface/Default with no shadow. */
    shadow: { type: Boolean, default: true },
    /** Figma Patterns/Sidebar Theme. Unset follows the AppShell (`pattern="grid"` draws border), else default. */
    theme: { type: String as PropType<SidebarTheme> },
    workspaceItems: { type: Array as PropType<SidebarItem[]>, default: () => [] },
    workspaceBar: { type: Boolean, default: true },
    /** The workspace rail's fill (Figma Master-Background). */
    railBackground: { type: String as PropType<SidebarRailBackground>, default: "default" },
    /** Accessible name of the flyout panel. Default: the locale's “Sub menu”. */
    subMenuLabel: { type: String },
    /** Called on Escape or a pointer press outside the sidebar and its flyout, so the owner can close it. */
    onSubMenuClose: { type: Function as PropType<(event: KeyboardEvent | PointerEvent) => void> },
  },
  emits: {
    itemClick: (item: SidebarItem) => Boolean(item),
    "update:collapsed": (collapsed: boolean) => typeof collapsed === "boolean",
  },
  slots: sidebarSlots,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    const shell = useSidebarShell();
    const instance = getCurrentInstance();
    const root = shallowRef<HTMLElement | null>(null);
    const openItems = shallowRef<OpenItems>({});
    const setOpenItems: SetOpenItems = (update) => { openItems.value = update(openItems.value); };
    const onItemClick: ItemClick = (item) => emit("itemClick", item);
    // The Sidebar keeps the rail when the app listens: `@collapsed-change` or `v-model:collapsed`.
    const owns = () => Boolean(props.onCollapsedChange || instance?.vnode.props?.["onUpdate:collapsed"]);
    const requestCollapse = (next: boolean) => {
      props.onCollapsedChange?.(next);
      emit("update:collapsed", next);
    };
    const state = () => sidebarState({ variant: props.variant, density: props.density, theme: props.theme, collapsed: props.collapsed, owns: owns(), shell: shell() });
    const panelCollapsed = () => { const now = state(); return now.variant === "workspace" ? false : now.collapsed; };
    provide(navKey, () => ({ selectedId: props.selectedId, linkAs: props.linkAs }));
    provide(rowsKey, () => ({ collapsed: panelCollapsed(), openItems: openItems.value, setOpenItems, onItemClick }));
    // The slot is only looked up here, never called: a slot runs inside the render only.
    const footerTooltip = useRailFooterTooltip(() => panelCollapsed() && Boolean(slots.footer));

    // Tells the AppShell beside it what it is: the shell shows its toggle, starts the rail from `collapsed` and, when this
    // Sidebar owns the rail, sends its toggle here (React: a layout effect).
    let unregister: (() => void) | undefined;
    const register = () => {
      unregister?.();
      unregister = shell()?.register?.({ canCollapse: state().variant !== "workspace", collapsed: props.collapsed, owns: owns(), request: requestCollapse });
    };
    onMounted(() => {
      register();
      // Each source on its own: the shell's state is a new object on each of its renders, its `register` stays the same.
      watch([() => shell()?.register, () => state().variant, () => props.collapsed, owns], register);
    });
    onBeforeUnmount(() => { unregister?.(); unregister = undefined; });

    // When the selection moves (a link elsewhere on the page), open the groups that hold the selected row. They stay open
    // after the selection leaves them until the user collapses them. `items` is written by each render.
    let items: SidebarItem[] = [];
    const openSelected = () => {
      const id = props.selectedId;
      if (id === undefined) return;
      const path = sidebarAncestorsOf(items, id);
      if (path.length) openItems.value = sidebarOpenPath(openItems.value, path);
    };
    onMounted(openSelected);
    watch(() => props.selectedId, openSelected, { flush: "post" });

    return () => {
      const labels = t.value;
      const { variant, collapsed, theme, density } = state();
      const { onCollapsedChange, expandRail } = sidebarCollapseHandlers(owns() ? requestCollapse : undefined, shell());
      const children = slots.default?.();
      const footer = slotContent(slots.footer);
      items = [...props.sections.flatMap((section) => section.items), ...slotMenuItems(children), ...slotMenuItems(footer)];
      const subMenu = slotContent(slots.subMenu);
      const flyout = subMenu
        ? h(SidebarFlyout, { label: props.subMenuLabel ?? labels.subMenu, onClose: props.onSubMenuClose, root: () => root.value }, { default: () => [subMenu] })
        : null;
      const rows: RowsArgs = { collapsed: panelCollapsed(), openItems: openItems.value, setOpenItems, onItemClick };
      const brandSlot = slotContent(slots.brand);
      const productName = slotContent(slots.productName) ?? (props.productName || undefined);

      /** Figma Body: the header, the Search slot, Body-Content and Footer-Content (React: SidebarPanel). */
      const panel = (className: string, options: { brand?: VNodeChild; brandSlots?: BrandSlots; search?: VNodeChild; searchCollapsed?: VNodeChild; subHeader?: VNodeChild; onCollapsedChange?: (collapsed: boolean) => void; expandRail?: () => void }) => {
        const shut = rows.collapsed;
        const { brand, brandSlots } = options;
        const footerPosition = footerTooltip.position();
        return h("div", { class: className }, [
          // A custom brand is the expanded header, followed by the collapse control; the rail shows logoCollapsed in its
          // place. The control stays the header's second child in both states, so focus stays on it.
          h("div", { class: "zen-sidebar__header" }, [
            !brand ? defaultBrand(brandSlots ?? {}, shut, options.onCollapsedChange)
              : shut && brandSlots?.logoCollapsed ? defaultBrand(brandSlots, shut)
              : h(Fragment, null, ([] as VNodeChild[]).concat(brand)),
            brand && options.onCollapsedChange ? h(SidebarCollapseButton, { collapsed: shut, onCollapsedChange: options.onCollapsedChange }) : null,
          ]),
          options.search ? h("div", { class: "zen-sidebar__search" }, [shut
            // Figma collapsed rail: Search becomes Button/Icon-Main Small Tertiary; activating it expands the panel.
            ? options.searchCollapsed ?? h(IconButton, { appearance: "main", level: "tertiary", size: "sm", "aria-label": labels.search, onClick: options.expandRail }, { icon: () => h(Icon, { name: "icon-search-medium-line" }) })
            : options.search]) : null,
          h("div", { class: "zen-sidebar__body" }, [options.subHeader ?? null, itemList(props.sections, children, rows)]),
          footer ? h("div", { class: "zen-sidebar__divider", "aria-hidden": "true" }) : null,
          footer ? h("div", { class: "zen-sidebar__footer" }, [h("div", { class: "zen-sidebar__footer-content", ...footerTooltip.footerProps() }, [footer])]) : null,
          footerPosition ? railLabel(footerPosition, footerPosition.label) : null,
        ]);
      };

      const rootAttributes = sidebarRootAttributes({ variant, background: props.background, divider: props.divider, shadow: props.shadow, theme, collapsed, density });
      const rootProps = { ...dataAttrs(attrs), ref: root, class: ["zen-sidebar", attrs.class], ...rootAttributes };

      if (variant === "workspace") {
        const workspaceBrand = slotContent(slots.workspaceBrand);
        const workspaceAction = slotContent(slots.workspaceAction);
        const workspaceFooter = slotContent(slots.workspaceFooter);
        const workspaceRows: RowsArgs = { ...rows, collapsed: true };
        return h("nav", { ...rootProps, "aria-label": (attrs["aria-label"] as string | undefined) ?? labels.workspaceNavigation }, [
          props.workspaceBar ? h("div", { class: "zen-sidebar__workspace-rail", "data-background": props.railBackground === "default" ? undefined : props.railBackground }, [
            h("div", { class: "zen-sidebar__workspace-header" }, [workspaceBrand ?? h("span", { class: "zen-sidebar__workspace-default-mark", "aria-hidden": "true" }, [h(Icon, { name: "icon-zen", size: "lg" })])]),
            h("div", { class: "zen-sidebar__workspace-body" }, [h("div", { class: "zen-sidebar__workspace-items" }, [
              ...props.workspaceItems.map((item) => itemRow({ ...item, icon: item.icon ?? h("span") }, workspaceRows)),
              workspaceAction ? h("div", { class: "zen-sidebar__workspace-action-slot" }, [workspaceAction]) : null,
            ])]),
            workspaceFooter ? h("div", { class: "zen-sidebar__workspace-footer" }, [workspaceFooter]) : null,
          ]) : null,
          // Figma Side-Bar/Master/Workspace has no Expand axis: the panel never collapses, so no collapse control.
          panel("zen-sidebar__workspace-main", {
            brand: brandSlot ?? (props.workspaceItems.length ? h(WorkspaceHeader, { items: props.workspaceItems, onSelect: onItemClick, action: slotContent(slots.headerAction) }) : undefined),
            search: slotContent(slots.search),
          }),
          flyout,
        ]);
      }

      return h("nav", { ...rootProps, "aria-label": (attrs["aria-label"] as string | undefined) ?? labels.mainNavigation }, [
        panel("zen-sidebar__surface", {
          brand: brandSlot,
          brandSlots: { logo: slotContent(slots.logo), logoCollapsed: slotContent(slots.logoCollapsed), productName },
          search: slotContent(slots.search),
          searchCollapsed: slotContent(slots.searchCollapsed),
          subHeader: slotContent(slots.subHeader),
          onCollapsedChange,
          expandRail,
        }),
        flyout,
      ]);
    };
  },
});

/**
 * Figma Primitives/Side-Bar/Menu-Item/Master (1536:27473) as a slot row (React: SidebarMenuItem): the fields of a
 * `SidebarItem`, in a Sidebar's default slot (Body-Content) or `footer`, a SidebarMenuSection or a SidebarSubMenu. It
 * reads the Sidebar's selection, rail and `@item-click`, exactly like a `sections` entry. Nested rows (Level=Child) are
 * `<SidebarMenuItem>` children; `icon`, `counter` and `trailing-action` also take a slot. `data-*` reach the row's group.
 */
export const SidebarMenuItem = defineComponent({
  name: "SidebarMenuItem",
  inheritAttrs: false,
  props: {
    id: { type: String, required: true },
    label: { type: String, required: true },
    icon: { type: String as PropType<IconName> },
    active: { type: Boolean, default: undefined },
    selected: { type: Boolean, default: undefined },
    disabled: { type: Boolean, default: undefined },
    state: { type: String as PropType<SidebarItemState> },
    theme: { type: String as PropType<SidebarItemTheme> },
    dropdown: { type: Boolean, default: undefined },
    counter: { type: [String, Number] },
    notificationDot: { type: Boolean, default: undefined },
    trailingAction: { type: [String, Number] },
    href: { type: String },
  },
  slots: Object as SlotsType<MenuItemSlots>,
  setup(props, { attrs, slots }) {
    const rows = inject(rowsKey, () => null);
    // Outside a Sidebar or flyout the row keeps its own open groups.
    const own = shallowRef<OpenItems>({});
    const setOwn: SetOpenItems = (update) => { own.value = update(own.value); };
    return () => {
      const shared = rows();
      const fields = Object.fromEntries(Object.entries(props).filter(([, value]) => value !== undefined));
      const item = menuItemOf({ ...dataAttrs(attrs), ...fields }, slots);
      return h(SidebarItemRow, { item, depth: 0, collapsed: shared?.collapsed ?? false, openItems: shared?.openItems ?? own.value, setOpenItems: shared?.setOpenItems ?? setOwn, onItemClick: shared?.onItemClick });
    };
  },
});

/**
 * A titled group of `<SidebarMenuItem>` rows in a slot (React: SidebarMenuSection), the template form of a `sections`
 * entry. The collapsed rail hides the title and opens later groups with a divider. `action` is a slot; `data-*` reach
 * the `<section>`.
 */
export const SidebarMenuSection = defineComponent({
  name: "SidebarMenuSection",
  inheritAttrs: false,
  props: {
    /** Section title: the Menu-Item section label (Body/Small). */
    label: { type: String },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; action?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => h("section", { ...dataAttrs(attrs), class: "zen-sidebar__section" }, [
      props.label ? sectionTitle(props.label, slotContent(slots.action)) : null,
      h("div", { class: "zen-sidebar__section-items" }, [slots.default?.()]),
    ]);
  },
});

/**
 * Figma Primitives/Sub-Header-Sidebar (16823:88101), React: SidebarSubHeader. The top of Body-Content while the Sidebar
 * shows a level inside the app (a project, a space): the back control (`@back`) over the level's title (Heading/4, one
 * line). Pass it in the Sidebar's `sub-header` slot; on the rail only the back control shows. `title` takes text or a
 * slot; `class` and `data-*` reach the root.
 */
export const SidebarSubHeader = defineComponent({
  name: "SidebarSubHeader",
  inheritAttrs: false,
  props: {
    title: { type: [String, Number] },
    /** The back control's accessible name. Default: the built-in "Back" label. */
    backLabel: { type: String },
    /** The title's heading level. Default 2: the first heading inside the navigation. */
    headingLevel: { type: Number as PropType<HeadingLevel>, default: 2 },
  },
  emits: { back: () => true },
  slots: Object as SlotsType<{ title?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    return () => h("div", { ...dataAttrs(attrs), class: ["zen-sidebar__sub-header", attrs.class] }, [
      h(IconButton, { appearance: "main", level: "tertiary", size: "sm", "aria-label": props.backLabel ?? t.value.back, onClick: () => emit("back") }, { icon: () => h(Icon, { name: "icon-chevron-left-line-medium" }) }),
      // On the rail (sidebar.css) the title stays in the accessibility tree; only its box goes.
      h(Heading, { level: props.headingLevel, textStyle: "Heading/4", truncate: true, class: "zen-sidebar__sub-header-title" }, { default: () => [slotContent(slots.title) ?? props.title] }),
    ]);
  },
});

/**
 * Figma Side-Bar/Sub → Sub-Item (React: SidebarSubMenu): the `search` slot (usually `<Search variant="popover" />`),
 * then the Item-List of Master rows (`items`, then `sections`), then the default slot's `<SidebarMenuItem>` rows (they
 * share `@item-click`) or other content. Pass it in the Sidebar's `sub-menu` slot. `class` and `data-*` reach the root.
 */
export const SidebarSubMenu = defineComponent({
  name: "SidebarSubMenu",
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<SidebarItem[]>, default: () => [] },
    /** Grouped rows with Menu-Item section titles (after `items`). */
    sections: { type: Array as PropType<SidebarSection[]>, default: () => [] },
  },
  emits: { itemClick: (item: SidebarItem) => Boolean(item) },
  slots: Object as SlotsType<{ default?: () => VNodeChild; search?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const openItems = shallowRef<OpenItems>({});
    const setOpenItems: SetOpenItems = (update) => { openItems.value = update(openItems.value); };
    const onItemClick: ItemClick = (item) => emit("itemClick", item);
    provide(rowsKey, () => ({ collapsed: false, openItems: openItems.value, setOpenItems, onItemClick }));
    return () => {
      const rows: RowsArgs = { collapsed: false, openItems: openItems.value, setOpenItems, onItemClick };
      const search = slotContent(slots.search);
      return h("div", { ...dataAttrs(attrs), class: ["zen-sidebar__sub-content", attrs.class] }, [
        search ? h("div", { class: "zen-sidebar__sub-search" }, [search]) : null,
        props.items.length ? h("div", { class: "zen-sidebar__sub-items" }, props.items.map((item) => itemRow(item, rows))) : null,
        props.sections.length ? itemList(props.sections, undefined, rows) : null,
        ...slotBlocks(slots.default?.(), (list, key) => h("div", { class: "zen-sidebar__sub-items", key }, list)),
      ]);
    };
  },
});
