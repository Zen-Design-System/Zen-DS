import { defineComponent, h, mergeProps, onBeforeUnmount, onMounted, onUpdated, ref, shallowRef, type PropType, type SlotsType, type VNodeChild } from "vue";
import {
  appShellActionModel, appShellCollapseToggle, appShellHeaderAttributes, appShellHeaderRows, appShellShowStacked, observeAppShellHeaderRow,
  type AppShellActionTone, type AppShellHeaderDensity, type AppShellHeaderRow, type AppShellHeaderTheme, type AvatarTheme, type IconName,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { useAppShellChrome } from "../../_shared/app-shell-chrome";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { notificationDot } from "../../_shared/notification-dot";
import { slotContent } from "../../_shared/slots";
import { useIconTooltip } from "../../_shared/tooltip";
import { phoneTrail } from "../../_shared/trail-back";
import { Avatar } from "../Avatar/Avatar";
import { IconButton } from "../Button/Button";
import { Icon } from "../Icon/Icon";

export { appShellHeaderDensities, appShellHeaderThemes, type AppShellActionTone, type AppShellHeaderDensity, type AppShellHeaderTheme } from "@zen-ds/core";

/**
 * Figma Header/AppShell (16783:71068), React: AppShellHeader. The header of Pattern/AppShell/Desktop: the top row (the
 * shell's collapse toggle, or on a narrow shell the menu button that opens the navigation drawer; then Top-Elements:
 * `leading` · `center` · `actions`, Primitives/Dashboard/Header Type=Navigation), the Main row (`main`, the page's own
 * header) and `sections` under it. A `leading` trail that does not fit beside the toggle and the actions takes a row of
 * its own; on a phone a Breadcrumbs gives way to Back. Pass it in the AppShell's `header` slot. `theme` and `density`
 * unset follow the shell (`pattern="grid"`: Border & Divider, Small). Every attribute reaches the `<header>`.
 */
export const AppShellHeader = defineComponent({
  name: "AppShellHeader",
  inheritAttrs: false,
  props: {
    /** Figma Theme: `default`, `border-divider` (a Pale line under the top row) or `borderless`. */
    theme: { type: String as PropType<AppShellHeaderTheme> },
    /** Figma Density: `medium` (Margin-Comfortable above) or `small` (Margin-Compact). */
    density: { type: String as PropType<AppShellHeaderDensity> },
  },
  slots: Object as SlotsType<{ leading?: () => VNodeChild; center?: () => VNodeChild; actions?: () => VNodeChild; main?: () => VNodeChild; sections?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const t = useZenLabels();
    const chrome = useAppShellChrome();
    const header = shallowRef<HTMLElement | null>(null);
    const row = shallowRef<HTMLElement | null>(null);
    const content = shallowRef<HTMLElement | null>(null);
    const toggleEl = shallowRef<HTMLElement | null>(null);
    const actionsEl = shallowRef<HTMLElement | null>(null);
    const stacked = ref(false);
    // The shell measures its header (the panes and the Sidebar stick under it).
    onMounted(() => chrome()?.registerHeader?.(header.value));

    // The top row's `leading` content is measured after every render with the other headers of this pass (the core's
    // appShellHeaderRows); the row, the trail and the actions are watched for size changes too (React: useStackedRow).
    let entry: AppShellHeaderRow | null = null;
    let stopObserving: (() => void) | undefined;
    let measured = { leading: false, actions: false };
    const afterRender = () => {
      const rowElement = row.value;
      const contentElement = measured.leading ? content.value : null;
      const actionsElement = measured.actions ? actionsEl.value : null;
      const same = entry && entry.row === rowElement && entry.content === contentElement && entry.toggle === toggleEl.value && entry.actions === actionsElement;
      if (!same) {
        stopObserving?.();
        stopObserving = undefined;
        if (entry) appShellHeaderRows.cancel(entry);
        entry = rowElement && contentElement ? {
          row: rowElement, content: contentElement, toggle: toggleEl.value, actions: actionsElement,
          show: (next) => { appShellShowStacked(header.value, next); stacked.value = next; },
        } : null;
        if (entry) stopObserving = observeAppShellHeaderRow(entry);
      }
      if (!entry) { stacked.value = false; return; }
      appShellHeaderRows.afterCommit(entry);
    };
    onMounted(afterRender);
    onUpdated(afterRender);
    onBeforeUnmount(() => {
      stopObserving?.();
      if (entry) appShellHeaderRows.cancel(entry);
    });

    return () => {
      const labels = t.value;
      const shell = chrome();
      const theme = props.theme ?? shell?.headerTheme ?? "default";
      const density = props.density ?? shell?.headerDensity ?? "medium";
      const leading = slotContent(slots.leading);
      // On a phone the top row's trail gives way: Back to the parent crumb on a child page, nothing on a root (§17).
      const shownLeading = shell?.phone && leading ? phoneTrail(leading) : leading;
      const center = slotContent(slots.center);
      const actions = slotContent(slots.actions);
      const main = slotContent(slots.main);
      const sections = slotContent(slots.sections);
      measured = { leading: Boolean(shownLeading), actions: Boolean(actions) };
      const toggleKind = shell?.toggle ?? null;
      const collapseToggle = appShellCollapseToggle(Boolean(shell?.sidebarCollapsed), labels);
      const toggle = toggleKind ? h("span", { ref: toggleEl, class: "zen-app-shell-header__toggle" }, [
        toggleKind === "menu"
          // zen-allow-filter-button: this button opens the navigation drawer (a dialog), not a choice list.
          ? h(IconButton, { appearance: "flat", level: "primary", size: "sm", "aria-label": labels.openNavigation, "aria-haspopup": "dialog", "aria-expanded": shell?.navOpen, onClick: shell?.openNav }, { icon: () => h(Icon, { name: "icon-menu-01-line" }) })
          : h(IconButton, { appearance: "flat", level: "primary", size: "sm", "aria-label": collapseToggle.label, "aria-expanded": !shell?.sidebarCollapsed, "aria-controls": shell?.sidebarId, onClick: shell?.toggleSidebar }, { icon: () => h(Icon, { name: collapseToggle.icon }) }),
      ]) : null;
      const hasTop = Boolean(toggle || shownLeading || center || actions);
      return h("header", {
        ...restAttrs(attrs),
        ref: header,
        class: ["zen-app-shell-header", attrs.class],
        style: attrs.style,
        ...appShellHeaderAttributes({ theme, density, stacked: stacked.value, phone: Boolean(shell?.phone), center: Boolean(center) }),
      }, [
        hasTop || main ? h("div", { class: "zen-app-shell-header__main" }, [
          hasTop ? h("div", { ref: row, class: "zen-app-shell-header__top" }, [
            toggle,
            // Top-Elements = Primitives/Dashboard/Header Type=Navigation (DashboardHeader's navigation row, drawn here: the
            // Vue DashboardHeader is in no wave yet): Leading-Slots · Center-Slots · Trailing-Slots.
            h("div", { class: "zen-dashboard-header zen-app-shell-header__bar", "data-type": "navigation", "data-center": center ? "true" : undefined }, [
              h("div", { class: "zen-dashboard-header__leading" }, [shownLeading ? h("div", { ref: content, class: "zen-app-shell-header__leading" }, [shownLeading]) : null]),
              center ? h("div", { class: "zen-dashboard-header__center" }, [center]) : null,
              actions ? h("div", { class: "zen-dashboard-header__trailing" }, [h("div", { ref: actionsEl, class: "zen-app-shell-header__actions" }, [actions])]) : null,
            ]),
          ]) : null,
          main ? h("div", { class: "zen-app-shell-header__element" }, [main]) : null,
        ]) : null,
        sections ? h("div", { class: "zen-app-shell-header__sections" }, [sections]) : null,
      ]);
    };
  },
});

/**
 * Figma Primitives/Dashboard/Header/Action-Item (12280:19532), React: AppShellAction. A header icon action (Button/Icon-Main
 * Medium Tertiary, or Icon-Flat with `appearance="flat"`) with an optional Notification-Dot: `count` (above 99 "99+",
 * the accessible name keeps the exact number) or `dot`. `aria-label` is its name and its 1s tooltip (`tooltip` changes
 * the tooltip, false turns it off). `icon` takes a name or a slot. `class` reaches the wrapper; every other attribute
 * and listener the button.
 */
export const AppShellAction = defineComponent({
  name: "AppShellAction",
  inheritAttrs: false,
  props: {
    /** Figma Leading-Icon by name; the `icon` slot takes any content. */
    icon: { type: String as PropType<IconName> },
    /** Figma Noti-type=Number: the unread count on a badge. 0 hides it. */
    count: { type: Number },
    /** Figma Noti-type=Dot: something new without a count. Hidden while a count shows. */
    dot: { type: Boolean, default: false },
    /** Figma Notification-Dot Theme: `default` Negative · `active` Positive · `accent`. */
    tone: { type: String as PropType<AppShellActionTone>, default: "default" },
    /** Figma Theme: `tertiary` (Button/Icon-Main Medium Tertiary) · `flat` (Button/Icon-Flat Medium Primary). */
    appearance: { type: String as PropType<"tertiary" | "flat">, default: "tertiary" },
    /** Tooltip text (default: `aria-label`, without the count), or false. The `tooltip` slot takes any content. */
    tooltip: { type: [String, Boolean] as PropType<string | false>, default: undefined },
  },
  slots: Object as SlotsType<{ icon?: () => VNodeChild; tooltip?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const t = useZenLabels();
    return () => {
      const label = (attrs["aria-label"] as string | undefined) ?? "";
      const action = appShellActionModel({ count: props.count, dot: props.dot, label, appearance: props.appearance, labels: t.value });
      const buttonSlots: Record<string, () => VNodeChild> = {};
      if (slots.icon) buttonSlots.icon = slots.icon;
      if (slots.tooltip) buttonSlots.tooltip = slots.tooltip;
      return h("span", { class: ["zen-app-shell-action", attrs.class], "data-appearance": props.appearance }, [
        h(IconButton, {
          ...restAttrs(attrs),
          style: attrs.style,
          appearance: action.button.appearance,
          level: action.button.level,
          size: "md",
          icon: props.icon,
          "aria-label": action.name,
          tooltip: props.tooltip ?? label,
        }, buttonSlots),
        action.badge !== undefined
          ? notificationDot({ class: "zen-app-shell-action__number", tone: props.tone, value: action.badge })
          : action.dot ? notificationDot({ class: "zen-app-shell-action__dot", tone: props.tone }) : null,
      ]);
    };
  },
});

/**
 * The account button at the end of the header's top row (React: AppShellAccount): Figma Avatar/Single Circle Medium as a
 * button, named "Account: <name>" (or `aria-label`), with the name as its tooltip (1s hover, at once on keyboard focus).
 * Put it in a Menu for the account actions: `<Menu align="end" :items="…"><template #trigger><AppShellAccount name="Ava
 * Chen" :src="photo" /></template></Menu>`. Keyboard focus shows the Avatar's own focus ring. Every attribute reaches the
 * `<button>`.
 */
export const AppShellAccount = defineComponent({
  name: "AppShellAccount",
  inheritAttrs: false,
  props: {
    /** The signed-in person's name: the accessible name, the tooltip and the initials without a photo. */
    name: { type: String, required: true },
    /** Photo URL (Figma Avatar/Single Theme=Photo). */
    src: { type: String },
    /** Initials colour without a photo. Default neutral. */
    theme: { type: String as PropType<Exclude<AvatarTheme, "photo">>, default: "neutral" },
    type: { type: String as PropType<"button" | "submit" | "reset">, default: "button" },
  },
  setup(props, { attrs }) {
    const t = useZenLabels();
    const ring = ref(false);
    // Name tooltip after 1s of hover, at once on keyboard focus, never on touch (house rule for icon-only controls).
    const tip = useIconTooltip(() => props.name, { placement: "bottom" });
    return () => {
      // bind() chains the tooltip's pointer and focus listeners after the caller's own (a Menu trigger passes some).
      const bound = tip.bind(mergeProps(restAttrs(attrs), {
        onFocus: (event: FocusEvent) => { ring.value = (event.currentTarget as HTMLElement).matches(":focus-visible"); },
        onBlur: () => { ring.value = false; },
      }));
      // One root element (the tooltip is teleported from inside it), so a Menu's template ref finds the button.
      return h("button", {
        ...bound,
        type: props.type,
        class: ["zen-app-shell-account", attrs.class],
        style: attrs.style,
        "aria-label": (attrs["aria-label"] as string | undefined) ?? t.value.accountOf(props.name),
      }, [
        // Without a photo, alt only generates the initials ("Ava Chen" → AC); the button's aria-label names it.
        h(Avatar, { size: "md", theme: props.src ? "photo" : props.theme, background: "subtle", src: props.src, alt: props.src ? "" : props.name, focus: ring.value }),
        tip.tooltip(),
      ]);
    };
  },
});
