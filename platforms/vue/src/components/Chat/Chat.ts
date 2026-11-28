import {
  Comment, defineComponent, Fragment, h, isVNode, onBeforeUnmount, onMounted, onUpdated, provide, ref, shallowRef, Teleport, Text, watch,
  type PropType, type SlotsType, type VNode, type VNodeChild,
} from "vue";
import {
  chatAvatarGroupSizes, chatAvatarOf, chatCallModel, chatComposerActions, chatComposerKey, chatConversationModel, chatFileBackground, chatFileIcon, chatFileTheme,
  chatHoldPlacement, chatHoverIcon, chatHoverToolbar, chatOpensMenu, chatPhotosModel, chatPickerExtra, chatPillKeepsKey, chatReactionEmojis, chatReactionGlyph,
  chatReactionOrder, chatReactionsModel, chatReadListModel, chatVoiceModel, chatVoiceSeekAt, chatVoiceSeekKey, createChatThreadPinState, localizeChatHoldActions,
  pinChatThread, scaleKey, typographyStyles, CHAT_HOLD_INITIAL_FOCUS, CHAT_HOLD_MS, CHAT_HOLD_SLOP, CHAT_PICKER_FOCUS,
  type ChatCallState, type ChatConversationCall, type ChatDevice, type ChatDomain, type ChatFileKind, type ChatHoverKind, type ChatHoverMenu, type ChatPerson,
  type ChatReaction, type ChatReactionKind, type ChatReplyTarget, type ChatSide, type IconName,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { chatDeviceKey, chatMessageKey, useChatDevice, useChatMessage } from "../../_shared/chat";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { useModal } from "../../_shared/modal";
import { hasContent, slotContent, slotText } from "../../_shared/slots";
import { useIconTooltip } from "../../_shared/tooltip";
import { Avatar } from "../Avatar/Avatar";
import { Badge } from "../Badge/Badge";
import { Button, IconButton } from "../Button/Button";
import { DockIcon } from "../DockIcon/DockIcon";
import { Icon } from "../Icon/Icon";
import { ListItem } from "../ListItem/ListItem";
import { Popover, type PopoverItemData } from "../Popover/Popover";
import { ZenPortal } from "../Portal/Portal";
import { TopNavigationActionButton } from "../TopNavigation/TopNavigation";
import { ChatEmojiPicker } from "./ChatEmojiPicker";
import { ChatReactorsPanel } from "./ChatReactors";
import { ChatComposerReply, ChatReplyQuote } from "./ChatReply";

export {
  chatHoldActions, chatHoldActionsFor, chatReactionEmojis, chatReactionGlyph, chatReactionOrder, chatVoiceSpeeds,
  type ChatCallState, type ChatDomain, type ChatFileKind, type ChatPerson, type ChatQuickReaction, type ChatReaction, type ChatReactionKind, type ChatSide,
} from "@zen-ds/core";
export { ChatEmojiPicker, chatEmojiSet } from "./ChatEmojiPicker";
export { ChatReactorsPanel } from "./ChatReactors";
export { ChatComposerReply, ChatReplyQuote, chatReplySummary, jumpToChatMessage, type ChatReplyKind, type ChatReplyLabels, type ChatReplyTarget } from "./ChatReply";

/** A hold / hover action of a message. An app keeps these in a ref: the icon is a name or a vnode, never VNodeChild. */
export interface ChatHoldAction {
  id: string;
  /** Menu text. The built-in actions' English labels (chatHoldActions) show in the ZenProvider locale. */
  label: string;
  /** An icon name ("icon-reply-solid") or your own icon vnode. */
  icon: IconName | VNode;
  destructive?: boolean;
}

/** A composer action (React: ChatComposer `actions` / `quickAction`): an icon name or vnode, its name and its handler. */
type ChatComposerAction = { icon: IconName | VNode; label: string; onClick?: () => void };

type Content = (() => VNodeChild) | undefined;

/** React's truthiness of a node (`time ? … : null`): text, a number but 0, or content. */
const filled = (value: VNodeChild) => Boolean(value) && hasContent(value);
/** A node prop as React takes it: the slot's content, else the prop's value. */
const contentOf = (slot: Content, value: VNodeChild): VNodeChild => slotContent(slot) ?? value;

/** The slot's top-level vnodes, fragments flattened, comments and empty text dropped. */
function topNodes(nodes: VNodeChild): VNodeChild[] {
  const out: VNodeChild[] = [];
  const walk = (node: VNodeChild) => {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (isVNode(node) && node.type === Fragment) { walk(node.children as VNodeChild); return; }
    if (isVNode(node) && (node.type === Comment || (node.type === Text && !node.children))) return;
    if (hasContent(node)) out.push(node);
  };
  walk(nodes);
  return out;
}

/** A person's Avatar: the photo, or their initials on their theme. */
const avatarOf = (person: ChatPerson, props: Record<string, unknown>) => {
  const avatar = chatAvatarOf(person);
  return h(Avatar, { theme: avatar.theme, background: "subtle", src: person.src, ...props }, avatar.initials === null ? undefined : { default: () => avatar.initials });
};

/** An action's icon as React's renderIcon draws it: a name becomes a decorative Icon, a vnode stays as it is. */
const actionIcon = (icon: IconName | VNode, props?: { class?: unknown }): VNode => (isVNode(icon) ? icon : iconPart(undefined, icon, props) as VNode);

/** A placement style as React writes it: number offsets in px. */
const placeStyle = (place: Record<string, unknown>) => Object.fromEntries(Object.entries(place).map(([key, value]) => [key, typeof value === "number" ? `${value}px` : value]));

/* ── Bubble and cards ─────────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * Figma Chat/Bubble/Text-You · Text-Others (React: ChatBubble): padding 12 (+4 text inset), Body/Base/Regular; the tail
 * corner is 4px. `time` (text, or the `time` slot) sits inside it. Only `data-*` attributes reach the root, as in React.
 */
export const ChatBubble = defineComponent({
  name: "ChatBubble",
  inheritAttrs: false,
  props: {
    side: { type: String as PropType<ChatSide>, required: true },
    domain: { type: String as PropType<ChatDomain>, default: "social" },
    time: { type: [String, Number] },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; time?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const time = contentOf(slots.time, props.time);
      return h("div", { ...dataAttrs(attrs), class: "zen-chat-bubble", "data-side": props.side, "data-domain": props.domain }, [
        h("p", { class: `zen-chat-bubble__text ${typographyStyles["Body/Base/Regular"]}` }, [slots.default?.()]),
        filled(time) ? h("span", { class: `zen-chat-bubble__time ${typographyStyles["Caption/Regular"]}` }, [time]) : null,
      ]);
    };
  },
});

/** Size line; Business adds the message time on its right (Figma Footed: Body/Small + Caption/Regular). */
function cardFooter(detail: VNodeChild, time: VNodeChild) {
  if (!filled(time)) return filled(detail) ? h("span", { class: `zen-chat-file__size ${typographyStyles["Body/Small/Regular"]}` }, [detail]) : null;
  return h("span", { class: "zen-chat-file__footer" }, [
    filled(detail) ? h("span", { class: `zen-chat-file__size ${typographyStyles["Body/Small/Regular"]}` }, [detail]) : null,
    h("span", { class: `zen-chat-file__time ${typographyStyles["Caption/Regular"]}` }, [time]),
  ]);
}

/**
 * Figma Chat/Bubble/File (6182:57708; React: ChatFile): 220 wide, a Small Dock-Icon by type (Doc blue · PDF red · Sheet
 * green Solid, Others Neutral Subtle), the name (Body/Base/Bold) and the size (text, or the `size` slot). With `href` it is
 * a download link; else a button that emits `open`. In a Business message the time sits beside the size.
 */
export const ChatFile = defineComponent({
  name: "ChatFile",
  inheritAttrs: false,
  props: {
    side: { type: String as PropType<ChatSide>, default: "others" },
    kind: { type: String as PropType<ChatFileKind>, default: "other" },
    name: { type: String, required: true },
    size: { type: [String, Number] },
    href: { type: String },
  },
  emits: { open: () => true },
  slots: Object as SlotsType<{ size?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const message = useChatMessage();
    return () => {
      const { domain, time } = message();
      const body = [
        h(DockIcon, { size: "small", theme: chatFileTheme[props.kind], background: chatFileBackground(props.kind), icon: chatFileIcon[props.kind] }),
        h("span", { class: "zen-chat-file__text" }, [
          h("span", { class: `zen-chat-file__name ${typographyStyles["Body/Base/Bold"]}` }, props.name),
          cardFooter(contentOf(slots.size, props.size), time?.()),
        ]),
      ];
      const root = { ...dataAttrs(attrs), class: "zen-chat-card zen-chat-file", "data-side": props.side, "data-domain": domain };
      return props.href
        ? h("a", { ...root, href: props.href, download: "" }, body)
        : h("button", { ...root, type: "button", onClick: () => emit("open") }, body);
    };
  },
});

/**
 * Figma Chat/Bubble/Call (6349:59813; React: ChatCall): a Small Dock-Icon with the call glyph (Red Solid only for an
 * incoming missed call), the title and `detail` (text, or the `detail` slot), then a full-width Small action when
 * `on-action` is given (a prop: the action shows only with it). Social: Button/Overlay Inverse; Business: Button/Flat
 * Primary, on missed calls only.
 */
export const ChatCall = defineComponent({
  name: "ChatCall",
  inheritAttrs: false,
  props: {
    side: { type: String as PropType<ChatSide>, default: "others" },
    type: { type: String as PropType<"audio" | "video">, default: "audio" },
    state: { type: String as PropType<ChatCallState>, default: "in-call" },
    detail: { type: [String, Number] },
    /** The action's text (the locale's Call back / Call again / Send voice message by default). */
    actionLabel: { type: String },
    onAction: { type: Function as PropType<() => void> },
  },
  slots: Object as SlotsType<{ detail?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const labels = useZenLabels();
    const message = useChatMessage();
    return () => {
      const { domain, time } = message();
      const { icon, title, action, showAction } = chatCallModel({ type: props.type, state: props.state, domain, hasAction: Boolean(props.onAction), labels: labels.value });
      return h("div", { ...dataAttrs(attrs), class: "zen-chat-card zen-chat-call", "data-side": props.side, "data-domain": domain, "data-action": showAction ? "true" : undefined }, [
        h("div", { class: "zen-chat-call__row" }, [
          h(DockIcon, { size: "small", theme: icon.theme, background: icon.background, icon: icon.icon }),
          h("span", { class: "zen-chat-file__text" }, [
            h("span", { class: `zen-chat-file__name ${typographyStyles["Body/Base/Bold"]}` }, title),
            cardFooter(contentOf(slots.detail, props.detail), time?.()),
          ]),
        ]),
        showAction
          ? h(Button, { appearance: domain === "business" ? "flat" : "overlay", level: domain === "business" ? "primary" : "inverse", size: "sm", class: "zen-chat-call__action", onClick: () => props.onAction?.() }, () => props.actionLabel ?? action)
          : null,
      ]);
    };
  },
});

/**
 * Figma Chat/Bubble/Voice (15084:80205; React: ChatVoice): the play / pause control (emits `playing-change` and
 * `update:playing` with the next state), the waveform (the played share full strength) and the speed. With `on-seek` the
 * waveform is a slider (a tap or drag, ←/→ 5 %, Home, End); with `on-speed-change` the speed is a button stepping
 * 1× → 1.5× → 2× (both props: the parts change only with them). Business adds the length, Ready to play / Playing and the time.
 */
export const ChatVoice = defineComponent({
  name: "ChatVoice",
  inheritAttrs: false,
  props: {
    side: { type: String as PropType<ChatSide>, default: "others" },
    /** The message's length ("0:32"). */
    duration: { type: String, required: true },
    /** Where playback is ("0:12"): Business shows "0:12 / 0:32" while playing. */
    elapsed: { type: String },
    /** The share already played, 0–1. */
    progress: { type: Number, default: 0 },
    /** Figma State: Playing (the control pauses) or Idle (it plays). Your audio element drives it. */
    playing: { type: Boolean, default: false },
    /** Playback speed (1, 1.5, 2). */
    speed: { type: Number, default: 1 },
    onSpeedChange: { type: Function as PropType<(speed: number) => void> },
    /** The message's sound levels, 0–1 each (Figma draws 34). */
    levels: { type: Array as PropType<readonly number[]> },
    onSeek: { type: Function as PropType<(progress: number) => void> },
  },
  emits: {
    playingChange: (playing: boolean) => typeof playing === "boolean",
    "update:playing": (playing: boolean) => typeof playing === "boolean",
  },
  setup(props, { attrs, emit }) {
    const labels = useZenLabels();
    const message = useChatMessage();
    return () => {
      const { domain, time } = message();
      const voice = chatVoiceModel({ progress: props.progress, levels: props.levels, playing: props.playing, speed: props.speed, elapsed: props.elapsed, duration: props.duration, labels: labels.value });
      const seekAt = (event: PointerEvent) => {
        const next = chatVoiceSeekAt(event.currentTarget as HTMLElement, event.clientX);
        if (next !== null) props.onSeek?.(next);
      };
      const { tabIndex, ...slider } = voice.slider;
      const seek = props.onSeek ? {
        ...slider,
        tabindex: tabIndex,
        onKeydown: (event: KeyboardEvent) => {
          const next = chatVoiceSeekKey(event.key, voice.share);
          if (next === null) return;
          event.preventDefault();
          props.onSeek?.(next);
        },
        onPointerdown: (event: PointerEvent) => { (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId); seekAt(event); },
        onPointermove: (event: PointerEvent) => { if ((event.currentTarget as HTMLElement).hasPointerCapture?.(event.pointerId)) seekAt(event); },
      } : { "aria-hidden": "true" };
      const business = domain === "business";
      const control = {
        icon: voice.control.icon,
        "aria-label": voice.control.label,
        size: "sm" as const,
        tooltip: false as const,
        onClick: () => {
          emit("playingChange", !props.playing);
          emit("update:playing", !props.playing);
        },
      };
      const timeContent = time?.();
      return h("div", { ...dataAttrs(attrs), class: "zen-chat-voice", "data-side": props.side, "data-domain": domain, "data-playing": props.playing || undefined }, [
        h("div", { class: "zen-chat-voice__playback" }, [
          props.side === "you"
            ? h(IconButton, { appearance: "overlay", level: "inverse", ...control })
            : h(IconButton, { appearance: "main", level: business ? "tertiary" : "surface", ...control }),
          h("span", { class: "zen-chat-voice__wave", ...seek }, voice.bars.map((bar, index) =>
            // zen-allow-inline-style: each bar's height is the message's sound level (a data value, not a token).
            h("span", { key: index, class: "zen-chat-voice__bar", "data-played": bar.played || undefined, style: { height: bar.height } }))),
          props.onSpeedChange
            ? h("button", { type: "button", class: `zen-chat-voice__speed ${typographyStyles["Label/Small/Medium"]}`, "aria-label": voice.speedLabel, onClick: () => props.onSpeedChange?.(voice.next) }, voice.speedText)
            : h("span", { class: `zen-chat-voice__speed ${typographyStyles["Label/Small/Medium"]}`, "aria-label": voice.speedLabel }, voice.speedText),
        ]),
        business ? h("div", { class: `zen-chat-voice__meta ${typographyStyles["Caption/Regular"]}` }, [
          h("span", { class: "zen-chat-voice__duration" }, voice.meta.duration),
          h("span", { class: "zen-chat-voice__status" }, voice.meta.status),
          filled(timeContent) ? h("span", { class: "zen-chat-voice__time" }, [timeContent]) : null,
        ]) : null,
      ]);
    };
  },
});

/**
 * Figma Chat/Photo/Grid-Slot (6347:52935; React: ChatPhotos): 1 · 2 · 3 · 4+ photos as tiles; the 4th shows "+N". A tile
 * emits `open` with its index. Business wraps the grid in a Surface card with the time under it.
 */
export const ChatPhotos = defineComponent({
  name: "ChatPhotos",
  inheritAttrs: false,
  props: {
    side: { type: String as PropType<ChatSide>, default: "others" },
    photos: { type: Array as PropType<Array<{ src: string; alt: string }>>, required: true },
  },
  emits: { open: (index: number) => typeof index === "number" },
  setup(props, { attrs, emit }) {
    const labels = useZenLabels();
    const message = useChatMessage();
    return () => {
      const { domain, time } = message();
      const { count, tiles } = chatPhotosModel(props.photos, labels.value);
      const grid = h("div", { ...dataAttrs(attrs), class: "zen-chat-photos", "data-side": props.side, "data-count": count }, tiles.map(({ photo, more, label }, index) =>
        h("button", { key: index, type: "button", class: "zen-chat-photos__tile", onClick: () => emit("open", index), "aria-label": label }, [
          h("img", { src: photo.src, alt: "" }),
          more ? h("span", { class: `zen-chat-photos__more ${typographyStyles["Heading/2"]}`, "aria-hidden": "true" }, `+${more}`) : null,
        ])));
      if (domain !== "business") return grid;
      const timeContent = time?.();
      return h("div", { ...dataAttrs(attrs), class: "zen-chat-card zen-chat-photo-card", "data-side": props.side, "data-domain": domain }, [
        grid,
        filled(timeContent) ? h("span", { class: `zen-chat-photo-card__time ${typographyStyles["Body/Small/Regular"]}` }, [timeContent]) : null,
      ]);
    };
  },
});

/* ── Reactions and read list ──────────────────────────────────────────────────────────────────────────────────────── */

/**
 * Figma Chat/Reaction/Status (React: ChatReactions): the pill on a bubble (total + up to 3 emojis). When it knows who
 * reacted (`by`, or your own `mine`), it is a button that opens the "Reactions" panel (ChatReactorsPanel). It stops
 * pointer and key events so pressing it never starts the message's hold-to-react. `on-remove-mine` (a prop) makes your
 * own row in the panel remove your reaction.
 */
export const ChatReactions = defineComponent({
  name: "ChatReactions",
  inheritAttrs: false,
  props: {
    reactions: { type: Array as PropType<ChatReaction[]>, required: true },
    mine: { type: String as PropType<ChatReactionKind> },
    onRemoveMine: { type: Function as PropType<() => void> },
    side: { type: String as PropType<ChatSide>, default: "others" },
    device: { type: String as PropType<ChatDevice>, default: "mobile" },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    const open = ref(false);
    const pill = shallowRef<HTMLButtonElement | null>(null);
    return () => {
      const t = labels.value;
      const { total, label, emojis, opensPanel } = chatReactionsModel(props.reactions, props.mine);
      const content = [
        total > 1 ? h("span", { class: typographyStyles["Body/Small/Regular"] }, String(total)) : null,
        h("span", { class: "zen-chat-reactions__emojis", "aria-hidden": "true" }, emojis.map((emoji) => h("span", { key: emoji.kind }, emoji.glyph))),
      ];
      if (!opensPanel) return h("span", { ...dataAttrs(attrs), class: "zen-chat-reactions", role: "img", "aria-label": t.reactionsSummary(label) }, content);
      return [
        h("button", {
          ...dataAttrs(attrs),
          ref: pill,
          type: "button",
          class: "zen-chat-reactions",
          "aria-label": t.showWhoReacted(label),
          "aria-haspopup": "dialog",
          "aria-expanded": open.value,
          onPointerdown: (event: PointerEvent) => event.stopPropagation(),
          onContextmenu: (event: MouseEvent) => event.stopPropagation(),
          // Keys that would open the hold layer stay on the pill; Escape still reaches the panel to close it.
          onKeydown: (event: KeyboardEvent) => { if (chatPillKeepsKey(event)) event.stopPropagation(); },
          onClick: (event: MouseEvent) => { event.stopPropagation(); open.value = !open.value; },
        }, content),
        h(ChatReactorsPanel, {
          reactions: props.reactions, mine: props.mine, onRemoveMine: props.onRemoveMine, glyph: chatReactionGlyph, device: props.device, side: props.side,
          open: open.value, onOpenChange: (next: boolean) => { open.value = next; }, anchorRef: pill,
        }),
      ];
    };
  },
});

/**
 * Figma Chat/Reaction/Emoji/Interactive (6101:61682; React: ChatReactionPicker): the Reaction-Bar's six emojis (the
 * chosen one pressed; an emoji from the panel adds a pressed button that removes it) and "+". `value` with
 * `@value-change` / `update:value` (undefined when the chosen emoji is pressed again, so `v-model:value` works). "+" calls
 * `on-more` (a prop) or, without it, opens the built-in emoji panel (ChatEmojiPicker) in place.
 */
export const ChatReactionPicker = defineComponent({
  name: "ChatReactionPicker",
  inheritAttrs: false,
  props: {
    value: { type: String as PropType<ChatReactionKind>, default: undefined },
    /** Accessible name of the bar; defaults to the locale's "React". */
    label: { type: String },
    /** Figma Reaction-Bar "+": replace the built-in emoji panel with your own full picker. */
    onMore: { type: Function as PropType<() => void> },
  },
  emits: {
    valueChange: (_kind: ChatReactionKind | undefined) => true,
    "update:value": (_kind: ChatReactionKind | undefined) => true,
  },
  setup(props, { attrs, emit }) {
    const labels = useZenLabels();
    // Figma Chat/Reaction-Bar always ends with "+" (Button/Icon-Main Small Tertiary); without `on-more` it opens the built-in panel.
    const more = ref(false);
    const change = (kind: ChatReactionKind | undefined) => {
      emit("valueChange", kind);
      emit("update:value", kind);
    };
    return () => {
      const t = labels.value;
      const { value } = props;
      if (more.value) {
        return h(ChatEmojiPicker, {
          ...dataAttrs(attrs),
          value,
          onPick: (emoji: string) => { more.value = false; change(emoji === value ? undefined : emoji); },
          onBack: () => { more.value = false; },
        });
      }
      const extra = chatPickerExtra(value);
      return h("div", { ...dataAttrs(attrs), class: "zen-chat-picker", role: "group", "aria-label": props.label ?? t.react }, [
        // English on purpose: the kind id ("heart", "lol"…) is the emoji's accessible name.
        ...chatReactionOrder.map((kind) => h("button", { key: kind, type: "button", class: "zen-chat-picker__emoji", "aria-label": kind, "aria-pressed": value === kind, onClick: () => change(value === kind ? undefined : kind) }, chatReactionEmojis[kind])),
        extra ? h("button", { type: "button", class: "zen-chat-picker__emoji", "aria-label": t.removeItem(extra), "aria-pressed": true, onClick: () => change(undefined) }, extra) : null,
        // zen-allow-filter-button: "+" opens the emoji panel (Figma Reaction-Bar), not a filter.
        h(IconButton, { appearance: "main", level: "tertiary", size: "sm", "aria-label": t.moreReactions, "aria-haspopup": "dialog", onClick: () => (props.onMore ? props.onMore() : (more.value = true)) }, { icon: () => h(Icon, { name: "icon-plus-line" }) }),
      ]);
    };
  },
});

/** Figma Chat/Section/Read-List (6101:61545; React: ChatReadList): 20px avatars (gap 4); more than 5 shows "+N". */
export const ChatReadList = defineComponent({
  name: "ChatReadList",
  inheritAttrs: false,
  props: {
    people: { type: Array as PropType<ChatPerson[]>, required: true },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    return () => {
      const { shown, more } = chatReadListModel(props.people);
      return h("span", { ...dataAttrs(attrs), class: "zen-chat-read", role: "img", "aria-label": labels.value.seenBy(props.people.map((p) => p.name).join(", ")) }, [
        // Figma Seen by=5+: a "+N" pill leads the row, then the five most recent readers.
        more ? h(Badge, { size: "small", theme: "neutral", background: "subtle", leadingIcon: false }, () => `+${more}`) : null,
        ...shown.map((person) => avatarOf(person, { key: person.name, size: "2xsmall", alt: "" })),
      ]);
    };
  },
});

/** Figma Chat/Section Time (7042:24411; React: ChatDateDivider): a centred Caption/Regular time stamp between runs. */
export const ChatDateDivider = defineComponent({
  name: "ChatDateDivider",
  inheritAttrs: false,
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(_props, { attrs, slots }) {
    return () => h("div", { ...dataAttrs(attrs), class: `zen-chat-date ${typographyStyles["Caption/Regular"]}`, role: "separator" }, [slots.default?.()]);
  },
});

/* ── Message: hover toolbar, hold layer ───────────────────────────────────────────────────────────────────────────── */

/**
 * The desktop Hover toolbar beside a bubble (React: ChatHoverActions): React · Reply · More (or Share · React · More on
 * photos, More on calls). React opens the Reaction-Bar and More the remaining hold actions, both in a Popover teleported
 * to the page's overlay layer.
 */
const ChatHoverActions = defineComponent({
  name: "ChatHoverActions",
  props: {
    kind: { type: String as PropType<ChatHoverKind>, required: true },
    side: { type: String as PropType<ChatSide>, required: true },
    reaction: { type: String as PropType<ChatReactionKind> },
    onReact: { type: Function as PropType<(kind: ChatReactionKind | undefined) => void> },
    onMoreReactions: { type: Function as PropType<() => void> },
    actions: { type: Array as PropType<ChatHoldAction[]>, default: () => [] },
    onAction: { type: Function as PropType<(id: string) => void> },
    /** Controlled menu (ChatMessage opens "more" on a desktop right-click / Shift+F10). */
    open: { type: String as PropType<ChatHoverMenu>, default: undefined },
    onOpenChange: { type: Function as PropType<(open: ChatHoverMenu) => void> },
    /** Opened from the bubble with the keyboard: focus moves into the menu and Escape hands it back via `onReturnFocus`. */
    fromBubble: { type: Boolean, default: false },
    onReturnFocus: { type: Function as PropType<() => void> },
  },
  setup(props) {
    const labels = useZenLabels();
    const toolbar = shallowRef<HTMLElement | null>(null);
    const ownOpen = ref<ChatHoverMenu>(null);
    // Opened with Enter / Space on its toolbar button (a click with detail 0): the list takes focus, as the bubble's does.
    const fromKeys = ref(false);
    // The buttons in the order drawn, to find the React and More buttons (anchors and focus targets) among them.
    let order: string[] = [];
    const buttonOf = (id: string) => {
      const index = order.indexOf(id);
      return index < 0 ? null : toolbar.value?.querySelectorAll<HTMLButtonElement>(":scope > button")[index] ?? null;
    };
    const reactButton = () => buttonOf("react");
    const moreButton = () => buttonOf("more");
    const setOpen = (next: ChatHoverMenu) => {
      if (props.open === undefined) ownOpen.value = next;
      props.onOpenChange?.(next);
    };
    // Closing a menu (Escape, outside click, a pick) hands focus back to its trigger unless the user moved it somewhere else.
    const close = (trigger: () => HTMLButtonElement | null) => {
      const { fromBubble, onReturnFocus } = props;
      setOpen(null);
      requestAnimationFrame(() => {
        const active = document.activeElement;
        if (active && active !== document.body && document.contains(active)) return;
        if (fromBubble && onReturnFocus) onReturnFocus(); else trigger()?.focus({ preventScroll: true });
      });
    };
    // The Reaction-Bar takes focus once per opening (the chosen emoji, else the first): each opening mounts a new Popover.
    const focusPicker = (vnode: VNode) => {
      const surface = (vnode.el as HTMLElement | null)?.closest?.(".zen-popover");
      surface?.querySelector<HTMLElement>(CHAT_PICKER_FOCUS)?.focus({ preventScroll: true });
    };
    return () => {
      const t = labels.value;
      const requested = props.open !== undefined ? props.open : ownOpen.value;
      const bar = chatHoverToolbar({ kind: props.kind, side: props.side, canReact: Boolean(props.onReact), actions: props.actions, requested });
      if (!bar) return null;
      order = bar.order;
      const { menu, open } = bar;
      const align = props.side === "you" ? "end" : "start";
      return h("div", {
        ref: toolbar,
        // Stop pointer/key events here: the bubble underneath listens for long-press / Enter to open the hold layer.
        class: "zen-chat-message__hover",
        role: "toolbar",
        "aria-label": t.messageActions,
        "data-side": props.side,
        "data-open": open ? "true" : undefined,
        onPointerdown: (event: PointerEvent) => event.stopPropagation(),
        onContextmenu: (event: MouseEvent) => event.stopPropagation(),
        onKeydown: (event: KeyboardEvent) => {
          event.stopPropagation();
          // Escape on the button of an open menu closes it here (focus stays on the button).
          if (event.key === "Escape" && open && (event.currentTarget as Element).contains(event.target as Node)) { event.preventDefault(); close(open === "react" ? reactButton : moreButton); }
        },
      }, [
        ...bar.order.map((id) => h(IconButton, {
          // zen-allow-secondary: Figma Chat Hover toolbar = Button/Icon-Flat Small Secondary. zen-allow-filter-button: React / More open message menus, not filters.
          key: id, appearance: "flat", level: "secondary", size: "sm", "aria-label": bar.label(id, t),
          "aria-haspopup": bar.opensMenu(id) ? "listbox" : undefined,
          "aria-expanded": bar.opensMenu(id) ? open === id : undefined,
          onClick: (event: MouseEvent) => {
            if (bar.opensMenu(id)) { fromKeys.value = event.detail === 0; setOpen(open === id ? null : id); } else props.onAction?.(id);
          },
        }, { icon: () => h(Icon, { name: chatHoverIcon[id] }) })),
        // Both menus are teleported to the page's overlay layer so they always sit above the thread.
        open === "react" ? h(ZenPortal, null, {
          // Only the Figma Chat/Reaction-Bar shows: the Popover supplies anchoring and outside-click dismissal, its chrome is
          // stripped (zen-chat-message__hover-popover), exactly like the Reaction-Bar in the mobile hold layer.
          default: () => [h(Popover, {
            open: true,
            onOpenChange: (next: boolean) => { if (!next) close(reactButton); },
            anchorRef: reactButton,
            align,
            "aria-label": t.react,
            class: "zen-chat-message__hover-popover",
            onKeydown: (event: KeyboardEvent) => {
              if (event.key !== "Escape") return;
              event.preventDefault();
              event.stopPropagation();
              const { fromBubble, onReturnFocus } = props;
              setOpen(null);
              if (fromBubble && onReturnFocus) onReturnFocus(); else reactButton()?.focus();
            },
          }, {
            default: () => [h(ChatReactionPicker, {
              value: props.reaction,
              label: t.reactToMessage,
              onVnodeMounted: focusPicker,
              onValueChange: (next: ChatReactionKind | undefined) => { props.onReact?.(next); setOpen(null); reactButton()?.focus(); },
              onMore: props.onMoreReactions ? () => { setOpen(null); props.onMoreReactions?.(); } : undefined,
            })],
          })],
        }) : null,
        open === "more" && menu.length ? h(ZenPortal, null, {
          default: () => [h(Popover, {
            class: "zen-chat-message__menu-popover",
            open: true,
            onOpenChange: (next: boolean) => { if (!next) close(moreButton); },
            anchorRef: moreButton,
            align,
            label: t.messageActions,
            autoFocus: props.fromBubble || fromKeys.value,
            onKeydown: (event: KeyboardEvent) => {
              if (event.key === "Escape" && props.fromBubble && props.onReturnFocus) { event.preventDefault(); event.stopPropagation(); setOpen(null); props.onReturnFocus(); }
            },
            items: menu.map((action): PopoverItemData => ({ id: action.id, label: action.label, leading: actionIcon(action.icon) })),
            onSelect: (item: PopoverItemData) => { props.onAction?.(item.id); close(moreButton); },
          })],
        }) : null,
      ]);
    };
  },
});

/**
 * Figma Chat/Bubble/Focused (6182:56277 · 57953 · 57708) on Chat/Mobile/Bubble/Overlay (React: ChatHoldLayer): the whole
 * screen dims and blurs; the pressed bubble stays in place with the Reaction-Bar 8px above it and a 240px Popover/Default
 * menu 8px below, aligned to its side and kept inside the screen. It renders into the nearest `[data-zen-overlay-root]`
 * (a device frame) or the page portal; focus is trapped and returns.
 */
const ChatHoldLayer = defineComponent({
  name: "ChatHoldLayer",
  props: {
    anchor: { type: null as unknown as PropType<HTMLElement | null>, default: null },
    side: { type: String as PropType<ChatSide>, required: true },
    onClose: { type: Function as PropType<() => void>, required: true },
    reaction: { type: String as PropType<ChatReactionKind> },
    onReact: { type: Function as PropType<(kind: ChatReactionKind | undefined) => void> },
    onMoreReactions: { type: Function as PropType<() => void> },
    actions: { type: Array as PropType<ChatHoldAction[]> },
    onAction: { type: Function as PropType<(id: string) => void> },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    const labels = useZenLabels();
    const panel = shallowRef<HTMLElement | null>(null);
    const stack = shallowRef<HTMLElement | null>(null);
    const root = () => props.anchor?.closest<HTMLElement>("[data-zen-overlay-root]") ?? null;
    const place = shallowRef<Record<string, unknown>>({ visibility: "hidden" });
    // The modal starts once the stack is placed: a hidden stack's emoji cannot take focus.
    const placed = ref(false);
    let observer: ResizeObserver | undefined;
    // Re-place whenever the stack changes size (the "+" emoji panel is taller than the bar), so it never leaves the screen.
    onMounted(() => {
      const anchor = props.anchor;
      const element = stack.value;
      if (!anchor || !element) return;
      const measure = () => { place.value = chatHoldPlacement(anchor, element, root(), props.side); };
      measure();
      placed.value = true;
      observer = new ResizeObserver(measure);
      observer.observe(element);
    });
    onBeforeUnmount(() => observer?.disconnect());
    useModal(() => placed.value, panel, true, (next) => { if (!next) props.onClose(); }, CHAT_HOLD_INITIAL_FOCUS);
    // Inside a container root (device frame) blur the app itself: backdrop-filter skips layers that composite on their own
    // (blurred bars, glass bubbles), so Figma's full-screen blur is applied as a filter on the root's other children.
    watch(root, (element, _old, onCleanup) => {
      if (!element) return;
      element.dataset.zenHolding = "true";
      onCleanup(() => { delete element.dataset.zenHolding; });
    }, { immediate: true });
    // The layer owns dismissal (backdrop tap, Escape via useModal); the menu Popover must not close it on outside
    // pointer-downs, or pressing the Reaction-Bar (outside the menu) would unmount the layer before the click lands.
    const choose = (id: string) => { props.onAction?.(id); props.onClose(); };
    return () => {
      const t = labels.value;
      const host = root();
      const { onReact, onMoreReactions } = props;
      const layer = h("div", {
        class: "zen-chat-hold",
        "data-contained": host ? "true" : undefined,
        onPointerdown: (event: PointerEvent) => { if (event.target === event.currentTarget) props.onClose(); },
      }, [
        h("div", { ref: panel, class: "zen-chat-hold__panel", role: "dialog", "aria-modal": "true", "aria-label": t.messageActions, tabindex: -1 }, [
          h("div", { ref: stack, class: "zen-chat-hold__stack", "data-side": props.side, style: placeStyle(place.value) }, [
            onReact ? h("div", { class: "zen-chat-hold__bar" }, [h(ChatReactionPicker, {
              value: props.reaction,
              onValueChange: (kind: ChatReactionKind | undefined) => { onReact(kind); props.onClose(); },
              label: t.reactToMessage,
              onMore: onMoreReactions ? () => { onMoreReactions(); props.onClose(); } : undefined,
            })]) : null,
            h("div", { class: "zen-chat-hold__bubble", inert: true, "aria-hidden": "true" }, [slots.default?.()]),
            props.actions?.length ? h(Popover, {
              class: "zen-chat-hold__menu",
              open: true,
              "aria-label": t.messageActions,
              items: props.actions.map((action): PopoverItemData => ({
                id: action.id,
                theme: "icon",
                label: action.destructive ? h("span", { class: "zen-chat-hold__danger" }, action.label) : action.label,
                leading: actionIcon(action.icon, { class: action.destructive ? "zen-chat-hold__danger" : undefined }),
              })),
              onSelect: (item: PopoverItemData) => choose(item.id),
            }) : null,
          ]),
        ]),
      ]);
      return host ? h(Teleport, { to: host }, [layer]) : h(ZenPortal, null, { default: () => [layer] });
    };
  },
});

/**
 * Long press (450ms, cancelled by moving > 8px), right-click, or Shift+F10 / ContextMenu / Enter / Space on the focused
 * bubble (React: useChatHold). `triggerProps(enabled)` are the bubble's props while hold-to-react is on.
 */
function useChatHold() {
  const open = ref(false);
  const pressing = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let start: { x: number; y: number } | null = null;
  let fired = false;
  const cancel = () => { clearTimeout(timer); start = null; pressing.value = false; };
  onBeforeUnmount(() => clearTimeout(timer));
  const triggerProps = (enabled: boolean): Record<string, unknown> => (enabled ? {
    tabindex: 0,
    // Opens the hold layer: a modal dialog (Reaction-Bar + actions).
    "aria-haspopup": "dialog",
    "aria-expanded": open.value,
    "aria-keyshortcuts": "Shift+F10",
    onPointerdown: (event: PointerEvent) => {
      if (event.button !== 0) return;
      fired = false;
      start = { x: event.clientX, y: event.clientY };
      pressing.value = true;
      clearTimeout(timer);
      timer = setTimeout(() => { fired = true; pressing.value = false; open.value = true; }, CHAT_HOLD_MS);
    },
    onPointermove: (event: PointerEvent) => { if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > CHAT_HOLD_SLOP) cancel(); },
    onPointerup: cancel,
    onPointerleave: cancel,
    onPointercancel: cancel,
    // A long press must not also trigger the card underneath (open file, call back).
    onClickCapture: (event: MouseEvent) => { if (fired) { event.preventDefault(); event.stopPropagation(); fired = false; } },
    onContextmenu: (event: MouseEvent) => { event.preventDefault(); cancel(); open.value = true; },
    onKeydown: (event: KeyboardEvent) => {
      if (event.target !== event.currentTarget) return;
      if (chatOpensMenu(event, true)) { event.preventDefault(); open.value = true; }
    },
  } : {});
  return { open, pressing, close: () => { open.value = false; }, triggerProps };
}

/**
 * Figma Chat/Conversation/Bubble (6349:64085; React: ChatMessage): the author's avatar (others), the bubble (plain text in
 * the default slot is wrapped in a ChatBubble; ChatFile / ChatCall / ChatPhotos / ChatVoice are drawn as they are),
 * reactions, and the time / status / read list under it. `time` and `status` take text or slots of those names.
 * Hold to react (mobile): a long press, right-click, or Shift+F10 / the Menu key / Enter on the focused bubble opens a
 * blurred layer with the Reaction-Bar (with `on-react`) and `hold-actions`; on desktop (ChatThread device="desktop") the
 * same actions live in the Hover toolbar. A picked action emits `hold-action`. `on-retry`, `on-react`, `on-more-reactions`
 * and `on-jump-to-reply` are props: the parts they enable show only with them. Only `data-*` attributes and `class`
 * reach the root, as in React.
 */
export const ChatMessage = defineComponent({
  name: "ChatMessage",
  inheritAttrs: false,
  props: {
    side: { type: String as PropType<ChatSide>, required: true },
    domain: { type: String as PropType<ChatDomain>, default: "social" },
    /** Others: who sent it (the avatar — the photo, or first + last name initials — and, with `showName`, the name). */
    author: { type: Object as PropType<ChatPerson> },
    /** Show the author's name above the bubble (Figma Name; group chats). */
    showName: { type: Boolean, default: false },
    /** Hide the avatar but keep its space (follow-up messages in a run). */
    continued: { type: Boolean, default: false },
    /** Business: inside the bubble (Caption/Regular). Social: under the bubble. Text, or the `time` slot. */
    time: { type: [String, Number] },
    /** Figma Sent: a status line under your last message ("Sent", "Seen"). Text, or the `status` slot. */
    status: { type: [String, Number] },
    /** Your message could not be sent: a Negative "Not delivered" line (with Retry when `on-retry` is given). */
    failed: { type: Boolean, default: false },
    onRetry: { type: Function as PropType<() => void> },
    reactions: { type: Array as PropType<ChatReaction[]> },
    /** Figma Chat/Section/Read-List: people who have seen the message. */
    seenBy: { type: Array as PropType<ChatPerson[]> },
    /** Message id (→ data-message-id): lets a reply's quote jump back to this message. */
    id: { type: String },
    /** This message replies to another: a quote of the original sits above the bubble (ChatReplyQuote). */
    replyTo: { type: Object as PropType<ChatReplyTarget> },
    /** Pressing the quote; defaults to scrolling to the original in the same thread and flashing it. */
    onJumpToReply: { type: Function as PropType<(id: string) => void> },
    /** The hold layer's / hover toolbar's actions (`chatHoldActions` for the Figma sets). */
    holdActions: { type: Array as PropType<ChatHoldAction[]> },
    /** Your reaction to this message (selected in the Reaction-Bar); `on-react` enables the bar. */
    reaction: { type: String as PropType<ChatReactionKind> },
    onReact: { type: Function as PropType<(kind: ChatReactionKind | undefined) => void> },
    /** Reaction-Bar "+": open a full emoji picker. */
    onMoreReactions: { type: Function as PropType<() => void> },
  },
  emits: { holdAction: (id: string) => typeof id === "string" },
  slots: Object as SlotsType<{ default?: () => VNodeChild; time?: () => VNodeChild; status?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const device = useChatDevice();
    const content = shallowRef<HTMLElement | null>(null);
    const hold = useChatHold();
    const hoverMenu = ref<ChatHoverMenu>(null);
    const menuFromKeys = ref(false);
    const timeOf = () => contentOf(slots.time, props.time);
    // The message a file / call / photo card sits in: Business cards take its time inside (Figma Footed).
    provide(chatMessageKey, () => ({ domain: props.domain, time: props.domain === "business" ? timeOf : undefined }));
    // Only the bubble's own keys open a menu that hands focus back to the bubble; what the toolbar opens or closes returns
    // focus to its button.
    const changeHoverMenu = (next: ChatHoverMenu) => { menuFromKeys.value = false; hoverMenu.value = next; };
    const onHoldAction = (id: string) => emit("holdAction", id);
    return () => {
      const t = labels.value;
      const { side, domain, author } = props;
      const children = slots.default?.();
      const isText = slotText(children ?? []) !== undefined;
      const only = topNodes(children);
      const single = only.length === 1 && isVNode(only[0]) ? (only[0] as VNode) : null;
      const kind: ChatHoverKind = isText ? "text" : single?.type === ChatPhotos ? "photo" : single?.type === ChatCall ? "call" : "file";
      // The built-in actions (chatHoldActions) follow the locale; labels the app wrote itself are shown as they are.
      const holdActions = props.holdActions && localizeChatHoldActions(props.holdActions, t.holdActions);
      // A call bubble takes no reactions: its hold layer and hover toolbar show only the actions popover.
      const reactable = kind === "call" ? undefined : props.onReact;
      const actionable = Boolean(holdActions?.length || reactable);
      const desktop = device() === "desktop";
      // Hold to react is mobile only. Desktop uses the Hover toolbar; a right-click, Shift+F10, the Menu key or Enter on
      // the focused bubble opens the toolbar's More menu instead — and the text stays selectable.
      const holdEnabled = actionable && !desktop;
      const desktopMenu = desktop && actionable ? {
        tabindex: 0,
        // Opens the toolbar's More list (a Popover listbox), so it announces a listbox.
        "aria-haspopup": "listbox",
        "aria-expanded": hoverMenu.value !== null,
        "aria-keyshortcuts": "Shift+F10",
        "data-menu": "true",
        onContextmenu: (event: MouseEvent) => { event.preventDefault(); menuFromKeys.value = false; hoverMenu.value = "more"; },
        onKeydown: (event: KeyboardEvent) => {
          if (event.target !== event.currentTarget) return;
          if (chatOpensMenu(event)) { event.preventDefault(); menuFromKeys.value = true; hoverMenu.value = "more"; }
        },
      } : {};
      const business = domain === "business";
      const bubble = (): VNodeChild => (isText
        ? h(ChatBubble, { side, domain }, business ? { default: () => slots.default?.(), time: () => timeOf() } : { default: () => slots.default?.() })
        : slots.default?.());
      const time = timeOf();
      const status = contentOf(slots.status, props.status);
      return h("div", {
        ...dataAttrs(attrs),
        class: ["zen-chat-message", attrs.class],
        "data-message-id": props.id,
        "data-side": side,
        "data-domain": domain,
        "data-reacted": props.reactions?.length ? "true" : undefined,
        "data-continued": props.continued ? "true" : undefined,
        "data-failed": props.failed ? "true" : undefined,
      }, [
        side === "others" ? h("div", { class: "zen-chat-message__avatar", "aria-hidden": props.continued || undefined }, [
          // No photo: the name's initials, which Avatar cuts to one letter at XSmall.
          !props.continued && author ? avatarOf(author, { size: "xsmall", alt: author.name }) : null,
        ]) : null,
        h("div", { class: "zen-chat-message__stack" }, [
          // A reply's caption ("Chi replied to Bao") already names the sender, so the name line is dropped (Messenger).
          props.showName && author && side === "others" && !props.replyTo ? h("span", { class: `zen-chat-message__name ${typographyStyles["Body/Small/Regular"]}` }, author.name) : null,
          props.replyTo ? h(ChatReplyQuote, { target: props.replyTo, side, replier: author?.name, onJump: props.onJumpToReply }) : null,
          h("div", {
            ref: content,
            class: "zen-chat-message__content",
            "data-holdable": holdEnabled ? "true" : undefined,
            "data-holding": hold.pressing.value ? "true" : undefined,
            ...hold.triggerProps(holdEnabled),
            ...desktopMenu,
          }, [
            bubble(),
            props.reactions?.length ? h(ChatReactions, { reactions: props.reactions, mine: props.reaction, onRemoveMine: reactable ? () => reactable(undefined) : undefined, side, device: device() }) : null,
            desktop && actionable ? h(ChatHoverActions, {
              kind, side, reaction: props.reaction, onReact: reactable, onMoreReactions: props.onMoreReactions, actions: holdActions, onAction: onHoldAction,
              open: hoverMenu.value, onOpenChange: changeHoverMenu, fromBubble: menuFromKeys.value, onReturnFocus: () => content.value?.focus(),
            }) : null,
          ]),
          hold.open.value ? h(ChatHoldLayer, {
            anchor: content.value, side, onClose: hold.close, reaction: props.reaction, onReact: reactable, onMoreReactions: reactable ? props.onMoreReactions : undefined,
            actions: holdActions, onAction: onHoldAction,
          }, { default: bubble }) : null,
          props.failed
            ? h("span", { class: `zen-chat-message__meta zen-chat-message__failed ${typographyStyles["Caption/Medium"]}`, role: "status" }, [
              h(Icon, { name: "icon-alert-circle-solid", size: "xs", decorative: true }),
              t.notDelivered,
              props.onRetry ? h("button", { type: "button", class: "zen-chat-message__retry", onClick: () => props.onRetry?.() }, t.retry) : null,
            ])
            : (domain === "social" && filled(time)) || filled(status)
              ? h("span", { class: `zen-chat-message__meta ${typographyStyles["Caption/Regular"]}` }, [domain === "social" ? time : null, status].filter(filled).map((part, index) => h("span", { key: index }, [part])))
              : null,
          props.seenBy?.length ? h(ChatReadList, { people: props.seenBy }) : null,
        ]),
      ]);
    };
  },
});

/* ── Thread, composer ─────────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * The scrollable thread (React: ChatThread): messages from different people get 16px, a run from one person 4px. It opens
 * at the latest message and stays pinned to the bottom when new messages arrive, unless the reader has scrolled up
 * (pinChatThread, after each render of its messages). `device` (Figma Device) sets the bubbles' caps and gives desktop
 * messages the hover toolbar. `aria-label` names the log (the locale's "Messages" by default).
 */
export const ChatThread = defineComponent({
  name: "ChatThread",
  inheritAttrs: false,
  props: {
    /** Figma Device: text caps at 220 (Mobile) / 516 (Desktop), photo grids at 260 / 400. */
    device: { type: String as PropType<ChatDevice>, default: "mobile" },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const labels = useZenLabels();
    provide(chatDeviceKey, () => props.device);
    const thread = shallowRef<HTMLElement | null>(null);
    // The reader's input, position and the messages seen outlive each run, which follows every render of the messages.
    const state = createChatThreadPinState();
    let stop: (() => void) | undefined;
    const pin = () => {
      stop?.();
      stop = thread.value ? pinChatThread(thread.value, state) : undefined;
    };
    onMounted(pin);
    onUpdated(pin);
    onBeforeUnmount(() => stop?.());
    return () => h("div", {
      ...dataAttrs(attrs),
      ref: thread,
      class: ["zen-chat-thread", attrs.class],
      "data-device": props.device,
      role: "log",
      "aria-label": (attrs["aria-label"] as string | undefined) ?? labels.value.messages,
      "aria-live": "polite",
    }, [slots.default?.()]);
  },
});

/**
 * Figma Chat-Control (6182:56819; React: ChatComposer): leading actions (plus · mic · photo; only plus while typing), the
 * pill field with an emoji action, and the trailing quick action (👍, which sends "👍") that becomes Send while typing.
 * Enter sends (`@send` with the trimmed text), Shift+Enter adds a line. Mobile actions are Nav-Action/Icon-Flat 44px,
 * desktop Button/Icon-Flat Medium 40px. `reply-to` shows the "Replying to …" bar (× or Escape calls `on-cancel-reply`, a
 * prop: the × shows only with it) and moves focus into the field. The emoji action emits `emoji`. Only `data-*`
 * attributes and `class` reach the `<form>`, as in React.
 */
export const ChatComposer = defineComponent({
  name: "ChatComposer",
  inheritAttrs: false,
  props: {
    /** Figma placeholder "Aa" (the locale's `composerPlaceholder` by default). */
    placeholder: { type: String },
    /** Accessible name of the field (the placeholder is not a label); the locale's "Message" by default. */
    label: { type: String },
    /** Figma Leading-Actions: an icon name or vnode, a label and a handler each. */
    actions: { type: Array as PropType<ChatComposerAction[]> },
    /** Figma Trailing-Actions when the field is empty: by default a 👍 "Send a like" that sends "👍" through `send`. */
    quickAction: { type: Object as PropType<ChatComposerAction> },
    device: { type: String as PropType<ChatDevice>, default: "mobile" },
    disabled: { type: Boolean, default: false },
    /** Replying to a message: a "Replying to …" bar above the field; setting it moves focus into the field. */
    replyTo: { type: Object as PropType<ChatReplyTarget> },
    onCancelReply: { type: Function as PropType<() => void> },
  },
  emits: {
    send: (text: string) => typeof text === "string",
    emoji: () => true,
  },
  setup(props, { attrs, emit }) {
    const labels = useZenLabels();
    const text = ref("");
    const field = shallowRef<HTMLTextAreaElement | null>(null);
    const sendTip = useIconTooltip(() => labels.value.send);
    // Reply moves focus into the field, after the patch (so it wins over the hold layer / More menu handing focus back to
    // the message they were opened from). A composer that mounts with a reply already set does not take focus.
    let lastReplyId = props.replyTo?.id;
    watch([() => props.replyTo?.id, () => props.disabled], ([replyId, disabled]) => {
      const previous = lastReplyId;
      lastReplyId = replyId;
      if (replyId === undefined || replyId === previous || disabled) return;
      field.value?.focus();
    }, { flush: "post" });
    const typing = () => text.value.trim().length > 0;
    const submit = (event?: Event) => {
      event?.preventDefault();
      if (!typing()) return;
      emit("send", text.value.trim());
      text.value = "";
    };
    const onKeydown = (event: KeyboardEvent) => {
      const key = chatComposerKey(event, { canCancelReply: Boolean(props.replyTo && props.onCancelReply) });
      if (key === "cancel-reply") { event.preventDefault(); props.onCancelReply?.(); } else if (key === "send") { event.preventDefault(); submit(); }
    };
    return () => {
      const t = labels.value;
      const { device, disabled } = props;
      const leading = props.actions ?? chatComposerActions(t);
      // The default 👍 sends a like through `send`, so a composer that keeps it has no dead button.
      const quickAction: ChatComposerAction = props.quickAction ?? { icon: "icon-thumbs-up-line", label: t.sendLike, onClick: () => emit("send", "👍") };
      const isTyping = typing();
      // Desktop: Button/Icon-Flat Medium (40/20, its own 1s name tooltip); mobile: the 44px Nav-Action.
      const action = (item: ChatComposerAction) => (device === "desktop"
        ? h(IconButton, { key: item.label, appearance: "flat", level: "primary", size: "md", ...(isVNode(item.icon) ? {} : { icon: item.icon }), "aria-label": item.label, onClick: item.onClick, disabled }, isVNode(item.icon) ? { icon: () => [item.icon as VNode] } : {})
        : h(TopNavigationActionButton, { key: item.label, action: { ...item, disabled }, variant: "flat-chat" }));
      return h("form", {
        ...dataAttrs(attrs),
        class: ["zen-chat-composer", attrs.class],
        "data-device": device,
        "data-typing": isTyping ? "true" : undefined,
        "data-replying": props.replyTo ? "true" : undefined,
        onSubmit: submit,
      }, [
        props.replyTo ? h(ChatComposerReply, { target: props.replyTo, onCancel: props.onCancelReply }) : null,
        // While typing the extra actions fold away so the field can grow (Figma State=Typing).
        h("div", { class: "zen-chat-composer__leading" }, (isTyping ? leading.slice(0, 1) : leading).map(action)),
        h("div", { class: "zen-chat-composer__field" }, [
          h("textarea", {
            ref: field,
            "aria-label": props.label ?? t.message,
            class: typographyStyles["Body/Base/Medium"],
            rows: 1,
            value: text.value,
            placeholder: props.placeholder ?? t.composerPlaceholder,
            disabled,
            onInput: (event: Event) => { text.value = (event.target as HTMLTextAreaElement).value; },
            onKeydown,
          }),
          // Figma: a flat emoji action sits inside the field's trailing edge.
          action({ icon: "icon-face-smile-line", label: t.addEmoji, onClick: () => emit("emoji") }),
        ]),
        h("div", { class: "zen-chat-composer__trailing" }, [
          !isTyping
            ? action(quickAction)
            : device === "desktop"
              ? h(IconButton, { type: "submit", class: "zen-chat-composer__send", appearance: "flat", level: "primary", size: "md", "aria-label": t.send, disabled }, { icon: () => h(Icon, { name: "icon-send-03-line" }) })
              : [
                h("button", sendTip.bind({ type: "submit", class: "zen-top-nav__action zen-chat-composer__send", "data-style": "flat-chat", "aria-label": t.send, disabled }), [h(Icon, { name: "icon-send-03-line", decorative: true })]),
                sendTip.tooltip(),
              ],
        ]),
      ]);
    };
  },
});

/* ── Conversation list ────────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * Figma Chat/Avatar-Group (6340:46191; React: ChatAvatarGroup): two overlapping avatars on the diagonal — Medium 40px
 * frame with 28px avatars, Small 32px with 20px avatars. Decorative: name the conversation in the surrounding text.
 */
export const ChatAvatarGroup = defineComponent({
  name: "ChatAvatarGroup",
  inheritAttrs: false,
  props: {
    people: { type: Array as PropType<ChatPerson[]>, required: true },
    /** Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<"lg" | "md" | "sm" | "large" | "medium" | "small">, default: "md" },
    online: { type: Boolean, default: false },
  },
  setup(props, { attrs }) {
    return () => h("span", { ...dataAttrs(attrs), class: ["zen-chat-group", attrs.class], "data-size": scaleKey(props.size, chatAvatarGroupSizes), "aria-hidden": "true" }, [
      ...props.people.slice(0, 2).map((person) => avatarOf(person, { key: person.name, size: "xsmall", alt: "" })),
      props.online ? h("span", { class: "zen-chat-group__status" }) : null,
    ]);
  },
});

/**
 * Figma Chat/Conversation-List/List-Item (7522:371057; React: ChatConversationItem), composed from ListItem: a 40px avatar
 * (or ChatAvatarGroup for a `group`), the name · time, then the preview — or the call (`call`, labelled by the locale or
 * `call-label`). `preview`, `call-label` and `time` take text or slots of those names. With `on-click` (a prop, as
 * ListItem's) the row is a button. Only `data-*` attributes reach the row, as in React.
 */
export const ChatConversationItem = defineComponent({
  name: "ChatConversationItem",
  inheritAttrs: false,
  props: {
    person: { type: Object as PropType<ChatPerson>, required: true },
    /** A group conversation shows two overlapping avatars (Figma Chat/Avatar-Group). */
    group: { type: Array as PropType<ChatPerson[]> },
    /** Last message (State=Text). Ignored when `call` is set. */
    preview: { type: [String, Number] },
    /** Last activity was a call. */
    call: { type: String as PropType<ChatConversationCall> },
    /** Override the call label (the locale's "Missed call", "Audio call", "Ongoing call…"). */
    callLabel: { type: [String, Number] },
    time: { type: [String, Number] },
    unread: { type: Boolean, default: false },
    online: { type: Boolean, default: false },
    selected: { type: Boolean, default: undefined },
    onClick: { type: Function as PropType<() => void> },
  },
  slots: Object as SlotsType<{ preview?: () => VNodeChild; callLabel?: () => VNodeChild; time?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const labels = useZenLabels();
    return () => {
      const t = labels.value;
      const { person } = props;
      const row = chatConversationModel({ call: props.call, unread: props.unread, labels: t });
      const leading = props.group?.length
        ? h(ChatAvatarGroup, { people: props.group, online: props.online })
        : avatarOf(person, { size: "medium", alt: "", status: props.online });
      return h(ListItem, { ...dataAttrs(attrs), class: "zen-chat-convo", selected: props.selected, onClick: props.onClick }, {
        leading: () => leading,
        title: () => h("span", { class: "zen-chat-convo__title" }, [
          h("span", { class: `zen-chat-convo__name ${typographyStyles[row.titleStyle]}` }, person.name),
          h("span", { class: `zen-chat-convo__time ${typographyStyles["Body/Small/Regular"]}`, "aria-hidden": "true" }, "•"),
          h("span", { class: `zen-chat-convo__time ${typographyStyles["Body/Small/Regular"]}` }, [contentOf(slots.time, props.time)]),
        ]),
        caption: () => h("span", { class: `zen-chat-convo__preview ${typographyStyles[row.subtitleStyle]}`, "data-tone": row.tone }, [
          row.call?.icon ? h(Icon, { name: row.call.icon, size: "sm", decorative: true }) : null,
          h("span", { class: "zen-chat-convo__preview-text" }, [row.call ? contentOf(slots.callLabel, props.callLabel) ?? row.call.label : contentOf(slots.preview, props.preview)]),
          row.unreadDot ? h("span", { class: "zen-chat-convo__unread", role: "img", "aria-label": t.unread }) : null,
        ]),
      });
    };
  },
});
