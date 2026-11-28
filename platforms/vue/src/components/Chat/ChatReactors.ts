import { defineComponent, Fragment, h, onBeforeUnmount, onMounted, ref, shallowRef, Teleport, useId, type PropType, type SlotsType, type VNodeChild } from "vue";
import { chatInitials, chatReactorsModel, typographyStyles, type AnchoredStyle, type ChatDevice, type ChatReaction, type ChatReactionKind, type ChatSide } from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { resolveElement, type ElementSource } from "../../_shared/element-ref";
import { useDismissableLayer } from "../../_shared/layers";
import { Avatar } from "../Avatar/Avatar";
import { BottomSheet } from "../BottomSheet/BottomSheet";
import { List, ListItem } from "../ListItem/ListItem";
import { useAnchoredPosition } from "../Popover/useAnchoredPosition";
import { useExclusivePopover } from "../Popover/useExclusivePopover";
import { ZenPortal } from "../Portal/Portal";
import { Tabs } from "../Tabs/Tabs";

/** A placement style as React writes it: number offsets in px. */
const px = (value: number | "auto" | undefined) => (typeof value === "number" ? `${value}px` : value);
const placementStyle = (style: AnchoredStyle | undefined) => (style
  ? { top: px(style.top), bottom: px(style.bottom), left: px(style.left), right: px(style.right), ...(style["--zen-anchor-width"] ? { "--zen-anchor-width": style["--zen-anchor-width"] } : null) }
  : undefined);

/** The emoji tabs (once there are two kinds) and the list of people (React: ChatReactorsList). */
const ChatReactorsList = defineComponent({
  name: "ChatReactorsList",
  props: {
    reactions: { type: Array as PropType<ChatReaction[]>, required: true },
    mine: { type: String as PropType<ChatReactionKind> },
    onRemoveMine: { type: Function as PropType<() => void> },
    glyph: { type: Function as PropType<(kind: ChatReactionKind) => string>, required: true },
    onDone: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    // The emoji tabs' and emoji's names stay English on purpose: they are the reaction kind ids ("heart", "lol"…).
    const labels = useZenLabels();
    const tabsId = `zen-chat-reactors-${useId().replace(/:/g, "")}`;
    const tab = ref("all");
    return () => {
      const t = labels.value;
      const { kinds, rows, count, shown } = chatReactorsModel(props.reactions, props.mine, t.you);
      const tabs = [
        { id: "all", label: t.allCount(rows.length) },
        // The emoji sits in its own opaque-coloured span: colour emoji take the alpha of `color`, so an unselected tab's
        // Neutral/Light text colour would fade them. Only the count follows the tab state.
        ...kinds.map((kind) => ({ id: String(kind), label: h(Fragment, null, [h("span", { class: "zen-chat-reactors__tab-emoji", "aria-hidden": "true" }, props.glyph(kind)), ` ${count(kind)}`]), "aria-label": `${kind}, ${count(kind)}` })),
      ];
      const people = h(List, { "aria-label": t.peopleWhoReacted, inset: "none" }, () => shown(tab.value).map((row) => {
        const removes = row.you && props.onRemoveMine;
        return h(ListItem, {
          key: row.key,
          title: row.you ? t.you : row.person.name,
          caption: removes ? t.tapToRemove : undefined,
          onClick: removes ? () => { props.onRemoveMine?.(); props.onDone(); } : undefined,
        }, {
          leading: () => h(Avatar, { size: "small", theme: row.person.src ? "photo" : row.person.theme ?? "neutral", background: "subtle", src: row.person.src, alt: "" }, row.person.src ? undefined : { default: () => chatInitials(row.person.name) }),
          trailing: () => h("span", { class: "zen-chat-reactors__emoji", role: "img", "aria-label": String(row.kind) }, props.glyph(row.kind)),
        });
      }));
      if (kinds.length < 2) return h("div", { class: "zen-chat-reactors" }, [people]);
      // With tabs, the list is the selected tab's panel: every tab's aria-controls points at `${tabsId}-panel-${id}`.
      return h("div", { class: "zen-chat-reactors" }, [
        h(Tabs, { size: "small", items: tabs, value: tab.value, onValueChange: (next: string) => { tab.value = next; }, "aria-label": t.filterReactions, idPrefix: tabsId }),
        h("div", {
          class: "zen-chat-reactors__panel",
          role: "tabpanel",
          id: `${tabsId}-panel-${tab.value}`,
          "aria-labelledby": tabs.some((item) => item.id === tab.value) ? `${tabsId}-tab-${tab.value}` : undefined,
        }, [people]),
      ]);
    };
  },
});

/**
 * Desktop: the Popover/Default surface under the pill — Popover's classes, placement (useAnchoredPosition), one popover at
 * a time and light dismiss, and the same keys (Escape closes and gives focus back to the pill) — as a dialog named by its
 * "Reactions" label (React: ChatReactorsPopover).
 */
const ChatReactorsPopover = defineComponent({
  name: "ChatReactorsPopover",
  props: {
    label: { type: String, required: true },
    side: { type: String as PropType<ChatSide>, required: true },
    onOpenChange: { type: Function as PropType<(open: boolean) => void>, required: true },
    anchorRef: { type: null as unknown as PropType<ElementSource>, required: true },
    /** The panel's data-* attributes. */
    data: { type: Object as PropType<Record<string, unknown>> },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    const root = shallowRef<HTMLElement | null>(null);
    const labelId = useId();
    const anchor = () => resolveElement(props.anchorRef);
    const placement = useAnchoredPosition(root, true, () => ({ align: props.side === "you" ? "end" : "start", anchor }));
    useExclusivePopover(true, () => props.onOpenChange(false), root, anchor);
    // Light dismiss: a pointer-down outside the panel and the pill, or Escape while focus is still on the pill.
    const isOutside = useDismissableLayer(() => true, () => [root.value, anchor()]);
    const onPointerDown = (event: PointerEvent) => {
      if (!isOutside(event.target as Node | null)) return;
      props.onOpenChange(false);
    };
    const onDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const active = document.activeElement;
      if (active && anchor()?.contains(active)) props.onOpenChange(false);
    };
    onMounted(() => {
      document.addEventListener("pointerdown", onPointerDown);
      document.addEventListener("keydown", onDocumentKeyDown);
    });
    onBeforeUnmount(() => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onDocumentKeyDown);
    });
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      props.onOpenChange(false);
      const pill = anchor();
      (pill?.matches("button, a[href], input, [tabindex]") ? pill : pill?.querySelector<HTMLElement>("button, a[href], input, [tabindex]"))?.focus();
    };
    return () => h("div", {
      ...dataAttrs(props.data ?? {}),
      ref: root,
      role: "dialog",
      "aria-labelledby": labelId,
      class: "zen-popover zen-chat-reactors__popover",
      style: placementStyle(placement.value.style),
      "data-side": placement.value.side,
      "data-search": "false",
      "data-scroll-bar": "true",
      onKeydown,
    }, [
      h("div", { id: labelId, class: `zen-popover__label ${typographyStyles["Body/Small/Medium"]}` }, props.label),
      h("div", { class: "zen-popover__items" }, [slots.default?.()]),
    ]);
  },
});

/**
 * Who reacted (React: ChatReactorsPanel; no Figma frame, composed from Zen parts): a Bottom Sheet on mobile (inside the
 * device frame's `[data-zen-overlay-root]` when there is one), a dialog on the Popover surface under the pill on desktop.
 * Tabs filter by emoji ("All 4 · ❤️ 3 · 👍 1"); each row is a List-Item (Avatar · name · the emoji). Your own reaction is
 * the "You" row, and pressing it calls `on-remove-mine` (a prop: the row is pressable only with it). `open` with
 * `@open-change` (or `v-model:open`); `anchor-ref` is the pill (a template ref, a getter or the element). Only `data-*`
 * attributes reach the panel, as in React.
 */
export const ChatReactorsPanel = defineComponent({
  name: "ChatReactorsPanel",
  inheritAttrs: false,
  props: {
    reactions: { type: Array as PropType<ChatReaction[]>, required: true },
    /** Your reaction (ChatMessage `reaction`): listed first as "You". */
    mine: { type: String as PropType<ChatReactionKind> },
    /** Pressing the "You" row removes your reaction (ChatMessage passes `onReact(undefined)`). */
    onRemoveMine: { type: Function as PropType<() => void> },
    glyph: { type: Function as PropType<(kind: ChatReactionKind) => string>, required: true },
    device: { type: String as PropType<ChatDevice>, required: true },
    side: { type: String as PropType<ChatSide>, required: true },
    open: { type: Boolean, required: true },
    /** The pill: anchors the desktop Popover and finds the device frame's overlay root on mobile. */
    anchorRef: { type: null as unknown as PropType<ElementSource>, required: true },
  },
  emits: {
    openChange: (open: boolean) => typeof open === "boolean",
    "update:open": (open: boolean) => typeof open === "boolean",
  },
  setup(props, { attrs, emit }) {
    const labels = useZenLabels();
    const setOpen = (next: boolean) => {
      emit("openChange", next);
      emit("update:open", next);
    };
    return () => {
      if (!props.open) return null;
      const t = labels.value;
      const list = () => h(ChatReactorsList, { reactions: props.reactions, mine: props.mine, onRemoveMine: props.onRemoveMine, glyph: props.glyph, onDone: () => setOpen(false) });
      if (props.device === "desktop") {
        // Teleported so the thread's scroll box never clips it; useAnchoredPosition still attaches it to the pill and flips it.
        return h(ZenPortal, null, {
          default: () => [h(ChatReactorsPopover, { data: dataAttrs(attrs), label: t.reactions, side: props.side, onOpenChange: setOpen, anchorRef: props.anchorRef }, { default: list })],
        });
      }
      const root = resolveElement(props.anchorRef)?.closest<HTMLElement>("[data-zen-overlay-root]") ?? null;
      // A fixed half-screen sheet (chat-reactors.css): switching emoji tabs changes the list, never the sheet's height.
      const sheet = h(BottomSheet, { ...dataAttrs(attrs), class: "zen-chat-reactors__sheet", open: true, onOpenChange: setOpen, title: t.reactions, inline: Boolean(root) }, { default: list });
      return root ? h(Teleport, { to: root }, [sheet]) : sheet;
    };
  },
});
