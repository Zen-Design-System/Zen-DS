import { defineComponent, getCurrentInstance, h, onMounted, onUnmounted, ref, shallowRef, useId, watch, type PropType, type SlotsType, type VNodeChild } from "vue";
import { startDockedPanel, typographyStyles, type SidePanelSize, type SidePanelType } from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { useInlineOverlay, useModal, useOverlayHost } from "../../_shared/modal";
import { hasContent, slotContent } from "../../_shared/slots";
import { IconButton } from "../Button/Button";
import { ModalActions, type DialogAction } from "../Dialog/Dialog";
import { Icon } from "../Icon/Icon";
import { usePresence } from "../Motion/usePresence";

export type { SidePanelSize, SidePanelType } from "@zen-ds/core";

const actionProp = { type: Object as PropType<DialogAction> };
const filled = (value: unknown) => value !== 0 && hasContent(value as VNodeChild);
type HeadingTag = "h1" | "h2" | "h3";

/**
 * Figma Side-Panel (1573:3128), React: SidePanel. Standard: a full-height Surface column rendered in place (the page
 * layout docks it); when it can close (an `@open-change` / `@close` handler or `v-model:open`), Escape closes it from the
 * panel or the page beside it and focus returns to the opener. Modal: a floating panel over the scrim, opened in a device
 * frame or the Zen portal; focus starts on the close button, Tab stays inside, Escape and the scrim close it, focus
 * returns to the opener. Sections: `top` (Top-Customize) · Header (back · title · close; caption; `headerContent`) ·
 * the default slot (Contents, scrolls) · Modal/Actions footer. `on-back` draws the back button. `title` and
 * `description` take text or a slot of the same name. Only `class` and `data-*` reach the panel.
 */
export const SidePanel = defineComponent({
  name: "SidePanel",
  inheritAttrs: false,
  props: {
    /** Whether it is shown (`v-model:open`); left out, it shows while mounted (`v-if`). */
    open: { type: Boolean, default: undefined },
    /** Called with false on Escape, a scrim click, the close button or an action without its own handler (`@open-change`). */
    onOpenChange: { type: Function as PropType<(open: boolean) => void> },
    /** Called at the same moments as `onOpenChange(false)` (`@close`). */
    onClose: { type: Function as PropType<() => void> },
    /** Figma Header Heading (Heading/3); the `title` slot takes any content. */
    title: { type: [String, Number] },
    /** Heading level of the title: 2 (default), or 1 / 3 to fit the page outline. Only the tag changes. */
    headingLevel: { type: Number as PropType<1 | 2 | 3>, default: 2 },
    /** Figma Caption (Body/Base/Regular); the `description` slot takes any content. */
    description: { type: [String, Number] },
    /** Figma Back-Container: a back button before the title, for a panel that drilled into a detail (`@back`). */
    onBack: { type: Function as PropType<() => void> },
    /** Accessible name of the back button. Default: the locale's “Back”. */
    backLabel: { type: String },
    /** Figma Type: Standard (docked beside the page, non-modal) · Modal (floating over a scrim, traps focus). */
    type: { type: String as PropType<SidePanelType>, default: "standard" },
    /** Figma Size: Default 440 · Small 360. */
    size: { type: String as PropType<SidePanelSize>, default: "default" },
    primaryAction: actionProp,
    secondaryAction: actionProp,
    /** Escape / scrim click close a modal panel (default true). */
    dismissible: { type: Boolean, default: true },
    /** Accessible name of the close button. Default: the locale's “Close panel”. */
    closeLabel: { type: String },
  },
  emits: { "update:open": (open: boolean) => typeof open === "boolean" },
  slots: Object as SlotsType<{ default?: () => VNodeChild; title?: () => VNodeChild; description?: () => VNodeChild; headerContent?: () => VNodeChild; top?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    const id = useId();
    const instance = getCurrentInstance();
    const inline = useInlineOverlay();
    const panel = shallowRef<HTMLElement | null>(null);
    const setOpen = (next: boolean) => {
      props.onOpenChange?.(next);
      emit("update:open", next);
      if (!next) props.onClose?.();
    };
    const shown = () => props.open ?? true;
    const modal = () => props.type === "modal";
    const client = ref(false);
    onMounted(() => { client.value = true; });
    // Stays mounted while the exit animation plays; focus return and scroll unlock already ran when `open` went false.
    const presence = usePresence(shown, () => (props.type === "modal" ? 200 : 120));
    // Modal: inside a device frame (`[data-zen-overlay-root]`) it opens in that frame, as Dialog does; elsewhere in the
    // Zen portal.
    const host = useOverlayHost(() => presence.value.mounted && modal() && !inline());
    // Modal: the shared modal behaviour (focus on Close, Tab trap, Escape, scroll lock, focus return), once it is placed.
    useModal(() => shown() && modal() && (inline() ? client.value : host.ready.value), panel, () => props.dismissible, setOpen, "[data-autofocus], .zen-side-panel__close", () => ({ isolate: !inline(), container: host.container.value }));
    // Standard: closes on Escape when the app listens (React: an onOpenChange or onClose handler; here `v-model:open` too).
    const closable = () => !modal() && Boolean(props.onOpenChange || props.onClose || instance?.vnode.props?.["onUpdate:open"]);
    let stopDocked: (() => void) | null = null;
    const syncDocked = () => {
      stopDocked?.();
      stopDocked = null;
      if (shown() && closable()) stopDocked = startDockedPanel(() => panel.value, setOpen);
    };
    onMounted(syncDocked);
    watch([shown, closable], syncDocked, { flush: "post" });
    onUnmounted(() => {
      stopDocked?.();
      stopDocked = null;
    });
    return () => {
      const { mounted, phase } = presence.value;
      if (!mounted) return null;
      const isModal = modal();
      const closing = phase === "closing";
      const description = slotContent(slots.description) ?? props.description;
      const describe = filled(description);
      const top = slotContent(slots.top);
      const headerContent = slotContent(slots.headerContent);
      const children = slotContent(slots.default);
      const Title = `h${props.headingLevel}` as HeadingTag;
      const aside = h("aside", {
        ...dataAttrs(attrs),
        ref: panel,
        "data-state": phase,
        inert: closing,
        "aria-hidden": closing || undefined,
        class: ["zen-side-panel", attrs.class],
        "data-type": props.type,
        "data-closable": closable() || undefined,
        "data-size": props.size,
        role: isModal ? "dialog" : "complementary",
        "aria-modal": isModal || undefined,
        "aria-labelledby": `${id}-title`,
        "aria-describedby": describe ? `${id}-desc` : undefined,
        tabindex: isModal ? -1 : undefined,
      }, [
        top ? h("div", { class: "zen-side-panel__top" }, [top]) : null,
        h("header", { class: "zen-side-panel__header" }, [
          // Figma Header row: the 32px Small Icon-Flat buttons sit in 20px Wrappers and overhang them by 6px (Standard
          // close), or in 28px Back- / Close-Containers (padding 2XSmall) and overhang by 2px (back; Modal close).
          h("div", { class: "zen-side-panel__heading" }, [
            props.onBack
              ? h(IconButton, { class: "zen-side-panel__back", appearance: "flat", level: "primary", size: "sm", "aria-label": props.backLabel ?? t.value.back, onClick: props.onBack }, { icon: () => h(Icon, { name: "icon-arrow-narrow-left-line" }) })
              : null,
            h(Title, { id: `${id}-title`, class: `zen-side-panel__title ${typographyStyles[isModal ? "Heading/4" : "Heading/3"]}` }, [slotContent(slots.title) ?? props.title]),
            h(IconButton, { class: "zen-side-panel__close", appearance: "flat", level: "primary", size: "sm", "aria-label": props.closeLabel ?? t.value.closePanel, onClick: () => setOpen(false) }, { icon: () => h(Icon, { name: "icon-x-small-line" }) }),
          ]),
          describe ? h("p", { id: `${id}-desc`, class: `zen-side-panel__description ${typographyStyles["Body/Base/Regular"]}` }, [description]) : null,
          headerContent ? h("div", { class: "zen-side-panel__header-content" }, [headerContent]) : null,
        ]),
        children ? h("div", { class: "zen-side-panel__body" }, [children]) : null,
        props.primaryAction || props.secondaryAction
          ? h(ModalActions, { class: "zen-side-panel__actions", primaryAction: props.primaryAction, secondaryAction: props.secondaryAction, onDefault: () => setOpen(false) })
          : null,
      ]);
      if (!isModal) return aside;
      if (!client.value) return null;
      const overlay = () => h("div", {
        class: "zen-side-panel-overlay",
        "data-state": phase,
        "data-contained": host.contained.value ? "true" : undefined,
        onPointerdown: (event: PointerEvent) => { if (!closing && props.dismissible && event.target === event.currentTarget) setOpen(false); },
      }, [aside]);
      if (inline()) return overlay();
      return [host.anchor(), host.ready.value ? host.place(overlay()) : null];
    };
  },
});
