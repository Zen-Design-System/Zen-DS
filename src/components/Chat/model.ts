/*
 * Chat's framework-free part (the web core, src/core): the types every chat part shares, the reaction set, the hold and
 * hover action sets, the keys that open a message's menu, what the file / call / voice / photo cards, the reaction pill,
 * the read list, the composer and the conversation row draw for a set of props, the hold layer's placement, the reply
 * preview, the emoji panel's filter and grid keys, and who reacted. React's Chat.tsx, ChatReply.tsx, ChatReactors.tsx,
 * ChatEmojiPicker.tsx and the Vue port draw from it. thread.ts holds the thread's scroll pinning (DOM only).
 */
import type { AvatarTheme } from "../Avatar/model";
import type { DockIconTheme } from "../DockIcon/model";
import type { IconName } from "../../icons/generated/names";
import { resolveZenLabels, type ZenLabels } from "../_shared/labels";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";

/** Figma Side: You (right, Bubble-Chat-You) · Others (left, Surface + Neutral/Subtle, with a 24px avatar). */
export type ChatSide = "you" | "others";
/** Figma Domain: Social (radius 20, time under the thread) · Business (radius 16, time inside the bubble). */
export type ChatDomain = "social" | "business";
/** Figma Device of a thread: Mobile (hold to react) · Desktop (the hover toolbar). */
export type ChatDevice = "mobile" | "desktop";
/** Figma Chat/Reaction/Emoji set. */
export const chatReactionEmojis = { like: "👍", heart: "❤️", lol: "😆", surprised: "😮", sad: "😢", angry: "😡" } as const;
/** One of the six quick reactions, or any emoji picked from the "+" panel. */
export type ChatQuickReaction = keyof typeof chatReactionEmojis;
export type ChatReactionKind = ChatQuickReaction | (string & {});
/** The glyph for a reaction: quick kinds map to their emoji, anything else is already an emoji. */
export const chatReactionGlyph = (kind: ChatReactionKind) => (chatReactionEmojis as Record<string, string>)[kind] ?? kind;
/** Figma Chat/Reaction-Bar order: Heart · LOL · Surprised · Sad · Angry · Like. */
export const chatReactionOrder: ChatQuickReaction[] = ["heart", "lol", "surprised", "sad", "angry", "like"];
/** The Reaction-Bar's extra pressed emoji: your reaction when it came from the "+" panel (not one of the six). */
export const chatPickerExtra = (value: ChatReactionKind | undefined) => (value !== undefined && !(chatReactionOrder as string[]).includes(value) ? value : undefined);

export interface ChatPerson { name: string; src?: string; theme?: AvatarTheme }
export interface ChatReaction {
  kind: ChatReactionKind;
  count?: number;
  /** Who reacted: pressing the pill then opens the "Reactions" panel (ChatReactorsPanel) listing them by emoji. */
  by?: ChatPerson[];
}

/** Two-letter initials for people without a photo: first + last name ("Nguyen Van Bao" → "NB"); one word gives one letter. */
export const chatInitials = (name: string) => {
  const words = name.split(/\s+/).filter(Boolean);
  return (words.length > 1 ? [words[0], words[words.length - 1]] : words).map((part) => Array.from(part)[0]).join("").toUpperCase();
};

/** A person's avatar: the photo, else their initials on their theme (Neutral by default). */
export const chatAvatarOf = (person: ChatPerson) => ({ theme: (person.src ? "photo" : person.theme ?? "neutral") as AvatarTheme, initials: person.src ? null : chatInitials(person.name) });

/* ── Hold and hover actions ───────────────────────────────────────────────────────────────────────────────────────── */

/** A hold / hover action as data: the icon by name (React's ChatHoldAction also takes an element). */
export interface ChatHoldActionData { id: string; label: string; icon: IconName; destructive?: boolean }

/** The built-in hold actions' labels in English (the `en` dictionary); every other locale translates them. */
const englishHoldLabels = resolveZenLabels("en").holdActions;
/** Built-in hold action id → its ZenLabels `holdActions` key. */
const holdLabelKeys = new Map<string, keyof ZenLabels["holdActions"]>([
  ["reply", "reply"], ["forward", "forward"], ["copy", "copy"], ["pin", "pin"], ["delete", "delete"], ["report", "report"], ["call-back", "callBack"], ["more", "more"],
]);

/** Built-in actions that still carry their English label take the given text; labels you wrote yourself stay. */
export function localizeChatHoldActions<A extends { id: string; label: string }>(actions: A[], labels: Partial<ZenLabels["holdActions"]>): A[] {
  return actions.map((action) => {
    const key = holdLabelKeys.get(action.id);
    const label = key && action.label === englishHoldLabels[key] ? labels[key] : undefined;
    return label === undefined || label === action.label ? action : { ...action, label };
  });
}

/**
 * Figma hold menus: text from others · your text · a call. Delete is Content/Negative/Light. The labels are English;
 * ChatMessage shows them in the ZenProvider locale (or pass labels to `chatHoldActionsFor`).
 */
export const chatHoldActions = {
  others: [
    { id: "reply", label: englishHoldLabels.reply, icon: "icon-reply-solid" },
    { id: "forward", label: englishHoldLabels.forward, icon: "icon-share-01-solid" },
    { id: "copy", label: englishHoldLabels.copy, icon: "icon-copy-solid" },
    { id: "delete", label: englishHoldLabels.delete, icon: "icon-trash-solid", destructive: true },
    { id: "more", label: englishHoldLabels.more, icon: "icon-dots-horizontal-line" },
  ],
  you: [
    { id: "reply", label: englishHoldLabels.reply, icon: "icon-reply-solid" },
    { id: "copy", label: englishHoldLabels.copy, icon: "icon-copy-solid" },
    { id: "delete", label: englishHoldLabels.delete, icon: "icon-trash-solid", destructive: true },
    { id: "more", label: englishHoldLabels.more, icon: "icon-dots-horizontal-line" },
  ],
  /** Figma Focused/File (6220:59108): Reply · Forward · Pin · Delete (plus the Reaction-Bar). */
  file: [
    { id: "reply", label: englishHoldLabels.reply, icon: "icon-reply-solid" },
    { id: "forward", label: englishHoldLabels.forward, icon: "icon-share-01-solid" },
    { id: "pin", label: englishHoldLabels.pin, icon: "icon-pin-02-solid" },
    { id: "delete", label: englishHoldLabels.delete, icon: "icon-trash-solid", destructive: true },
  ],
  /** Figma Focused/Call, Side=Others: Call back · Report · Delete (no Reaction-Bar). */
  call: [
    { id: "call-back", label: englishHoldLabels.callBack, icon: "icon-phone-incoming-solid" },
    { id: "report", label: englishHoldLabels.report, icon: "icon-alert-triangle-solid" },
    { id: "delete", label: englishHoldLabels.delete, icon: "icon-trash-solid", destructive: true },
  ],
  /** Figma Focused/Call, Side=You: Call back · Delete. */
  callYou: [
    { id: "call-back", label: englishHoldLabels.callBack, icon: "icon-phone-incoming-solid" },
    { id: "delete", label: englishHoldLabels.delete, icon: "icon-trash-solid", destructive: true },
  ],
} satisfies Record<string, ChatHoldActionData[]>;

/**
 * The Figma hold/hover action set for a message: text & photos by side, files their own, calls by side.
 * `labels` (e.g. `useZenLabels().holdActions`, or a few entries of it) replaces the English action text.
 */
export function chatHoldActionsFor(kind: "text" | "photo" | "file" | "call" | "voice", side: ChatSide, labels?: Partial<ZenLabels["holdActions"]>): ChatHoldActionData[] {
  // A voice message is held like a file (Reply · Forward · Pin · Delete): there is no text to copy.
  const actions: ChatHoldActionData[] = kind === "file" || kind === "voice" ? chatHoldActions.file : kind === "call" ? (side === "you" ? chatHoldActions.callYou : chatHoldActions.call) : chatHoldActions[side];
  return labels ? localizeChatHoldActions(actions, labels) : actions;
}

/** What a message holds, for its hover toolbar: a text, a file (or anything else), a photo grid or a call. */
export type ChatHoverKind = "text" | "file" | "photo" | "call";
/** The hover toolbar's open menu: the Reaction-Bar, the More list, or none. */
export type ChatHoverMenu = "react" | "more" | null;
type ChatHoverButton = "react" | "reply" | "forward" | "more";

/** Figma desktop Hover (Text/File/Photo/Call "Actions", Button/Icon-Flat Small Secondary 32px, gap 0, 8px beside the
 *  bubble, vertically centred): Text & File = React · Reply · More, Photo = Share · React · More, Call = More.
 *  Others read left→right away from the bubble; for "you" the row is mirrored so React stays next to the bubble. */
const chatHoverOrder: Record<ChatHoverKind, ChatHoverButton[]> = {
  text: ["react", "reply", "more"], file: ["react", "reply", "more"], photo: ["forward", "react", "more"], call: ["more"],
};
/** The hover toolbar's icon per button. */
export const chatHoverIcon = { react: "icon-face-smile-line", reply: "icon-reply-solid", forward: "icon-share-01-line", more: "icon-dots-vertical-line" } as const;

/**
 * What the hover toolbar draws: its buttons in reading order, the More list (the hold actions the row does not already
 * show) and the menu that is open, or null when it has no button. A context-menu request for "more" falls back to React
 * when there is no More menu (e.g. a text with only reactions).
 */
export function chatHoverToolbar<A extends { id: string; label: string }>({ kind, side, canReact, actions, requested }: { kind: ChatHoverKind; side: ChatSide; canReact: boolean; actions: A[]; requested: ChatHoverMenu }) {
  const has = (id: string) => actions.some((action) => action.id === id);
  const shown = chatHoverOrder[kind].filter((id) => id === "react" ? canReact : id === "more" ? actions.length > 0 : has(id));
  if (!shown.length) return null;
  const order = side === "you" ? [...shown].reverse() : shown;
  // "More" lists the hold actions the row doesn't already show (one list for hold and hover — chatHoldActions).
  const menu = actions.filter((action) => action.id !== "more" && !shown.includes(action.id as never));
  const open: ChatHoverMenu = requested === "more" && !(shown.includes("more") && menu.length) ? (shown.includes("react") ? "react" : null) : requested;
  const label = (id: string, labels: ZenLabels) => id === "react" ? labels.react : id === "more" ? labels.moreActions : actions.find((action) => action.id === id)?.label ?? id;
  /** React and More open a menu (a listbox); Reply and Share act at once. */
  const opensMenu = (id: string): id is "react" | "more" => id === "react" || id === "more";
  return { order, menu, open, label, opensMenu };
}

/** A key event as the chat parts read it. */
export type ChatKeyEvent = { key: string; shiftKey: boolean };

/**
 * The keys on a focused bubble that open its menu: Shift+F10, the Menu key and Enter open the desktop More menu and the
 * mobile hold layer; Space (`space`) opens the hold layer too.
 */
export const chatOpensMenu = (event: ChatKeyEvent, space = false) =>
  event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey) || event.key === "Enter" || (space && event.key === " ");

/** Keys that would open the message's hold layer stay on the reaction pill (Escape still reaches the panel). */
export const chatPillKeepsKey = (event: ChatKeyEvent) => ["Enter", " ", "ContextMenu"].includes(event.key) || (event.key === "F10" && event.shiftKey);

/** Long press: 450ms, cancelled by a move of more than 8px. */
export const CHAT_HOLD_MS = 450;
export const CHAT_HOLD_SLOP = 8;
/** The hold layer's emoji and menu items: the first one takes focus when it opens. */
export const CHAT_HOLD_INITIAL_FOCUS = ".zen-chat-picker__emoji, .zen-popover__item";
/** The Reaction-Bar's emoji that takes focus when it opens: the chosen one, else the first. */
export const CHAT_PICKER_FOCUS = ".zen-chat-picker__emoji[aria-pressed='true'], .zen-chat-picker__emoji";

/**
 * Where the hold layer's stack sits (Figma Chat/Bubble/Focused): the pressed bubble stays in place, the Reaction-Bar 8px
 * above it, the whole stack kept between the screen's 48px top and 20px bottom insets, aligned to the bubble's side.
 * Measured in the device frame `root` (scaled previews included), else the window. Offsets are px numbers.
 */
export function chatHoldPlacement(anchor: HTMLElement, stack: HTMLElement, root: HTMLElement | null, side: ChatSide): { top: number; left?: number; right?: number; "--zen-chat-hold-bubble": string } {
  const frame = root?.getBoundingClientRect() ?? { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight };
  const scale = root ? frame.width / root.offsetWidth || 1 : 1;
  const width = root ? root.offsetWidth : window.innerWidth;
  const height = root ? root.offsetHeight : window.innerHeight;
  const bubble = anchor.getBoundingClientRect();
  const bar = stack.querySelector<HTMLElement>(".zen-chat-hold__bar");
  const barOffset = bar ? bar.offsetHeight + 8 : 0;
  const top = (bubble.top - frame.top) / scale - barOffset;
  const stackHeight = stack.offsetHeight;
  const safeTop = 48, safeBottom = 20;
  const clamped = Math.max(safeTop, Math.min(top, height - safeBottom - stackHeight));
  const x = side === "you" ? { right: width - (bubble.right - frame.left) / scale } : { left: (bubble.left - frame.left) / scale };
  return { top: clamped, ...x, "--zen-chat-hold-bubble": `${bubble.width / scale}px` };
}

/* ── Cards: file, call, voice, photos ─────────────────────────────────────────────────────────────────────────────── */

export type ChatFileKind = "doc" | "pdf" | "sheet" | "other";
/** A file's Dock Icon colour by type: Doc blue · PDF red · Sheet green; others Neutral. */
export const chatFileTheme: Record<ChatFileKind, DockIconTheme> = { doc: "blue", pdf: "red", sheet: "green", other: "neutral" };
/* Figma Type=Others is a Neutral Subtle Dock-Icon; the typed files are Solid. */
export const chatFileBackground = (kind: ChatFileKind) => (kind === "other" ? "subtle" : "solid");
export const chatFileIcon: Record<ChatFileKind, IconName> = { doc: "icon-file-doc-line", pdf: "icon-file-doc-line", sheet: "icon-table-line", other: "icon-file-attachment-05-line" };

export type ChatCallState = "in-call" | "in-missed" | "out-call" | "out-missed";
/** Figma Chat/Bubble/Call glyphs (solid) per Type × State; only an incoming missed call is Red Solid, the rest Neutral Subtle. */
const callGlyph: Record<"audio" | "video", Record<ChatCallState, IconName>> = {
  audio: { "in-call": "icon-phone-incoming-solid", "out-call": "icon-phone-outgoing-solid", "in-missed": "icon-phone-x-solid", "out-missed": "icon-phone-x-solid" },
  video: { "in-call": "icon-video-in-solid", "out-call": "icon-video-out-solid", "in-missed": "icon-video-recorder-x-solid", "out-missed": "icon-video-recorder-x-solid" },
};
/** Figma copy: "Audio call" / "Missed audio call" (video alike); the button says Call back (a call, or one you missed — Figma's
 * "Call Back") or Call again (they missed yours). Built-in labels are sentence case. */
const callTitle = (t: ZenLabels, type: "audio" | "video", state: ChatCallState) =>
  state.endsWith("missed") ? (type === "audio" ? t.missedAudioCall : t.missedVideoCall) : type === "audio" ? t.audioCall : t.videoCall;
const callAction = (t: ZenLabels): Record<ChatCallState, string> => ({ "in-call": t.callBack, "out-call": t.callBack, "in-missed": t.callBackMissed, "out-missed": t.callAgain });
/** Business shows an action only on missed calls: Call back (you missed it) · Send voice message (they missed yours). */
const businessCallAction = (t: ZenLabels): Partial<Record<ChatCallState, string>> => ({ "in-missed": t.callBackMissed, "out-missed": t.sendVoice });

/** What a call card draws: its Dock Icon (Red Solid for an incoming missed call), title and the action's default text. */
export function chatCallModel({ type, state, domain, hasAction, labels }: { type: "audio" | "video"; state: ChatCallState; domain: ChatDomain; hasAction: boolean; labels: ZenLabels }) {
  const alert = state === "in-missed";
  const action = domain === "business" ? businessCallAction(labels)[state] : callAction(labels)[state];
  return {
    icon: { theme: (alert ? "red" : "neutral") as DockIconTheme, background: (alert ? "solid" : "subtle") as "solid" | "subtle", icon: callGlyph[type][state] },
    title: callTitle(labels, type, state),
    action,
    showAction: hasAction && (domain !== "business" || Boolean(action)),
  };
}

/** Playback speeds a voice message steps through (the "1×" button). */
export const chatVoiceSpeeds = [1, 1.5, 2] as const;
/** Figma Chat/Bubble/Voice's waveform: 34 levels of a 32px row. */
const CHAT_VOICE_LEVELS = [8, 12, 18, 10, 24, 30, 16, 22, 12, 26, 32, 20, 14, 24, 18, 10, 16, 28, 22, 12, 30, 24, 16, 10, 20, 28, 18, 12, 24, 16, 10, 18, 12, 6].map((px) => px / 32);

const clampShare = (value: number) => Math.max(0, Math.min(1, value));

/** What a voice message draws: the bars (played ones full strength), the control, the speed and the slider's value. */
export function chatVoiceModel({ progress, levels, playing, speed, elapsed, duration, labels }: { progress: number; levels?: readonly number[]; playing: boolean; speed: number; elapsed?: string; duration: string; labels: ZenLabels }) {
  const bars = levels ?? CHAT_VOICE_LEVELS;
  const share = clampShare(progress);
  const played = Math.round(share * bars.length);
  const speedText = `${speed}×`;
  return {
    bars: bars.map((level, index) => ({ played: index < played, height: `${clampShare(level) * 100}%` })),
    share,
    control: { icon: (playing ? "icon-pause-solid" : "icon-play-solid") as IconName, label: playing ? labels.pauseVoiceMessage : labels.playVoiceMessage },
    next: chatVoiceSpeeds[(chatVoiceSpeeds.indexOf(speed as (typeof chatVoiceSpeeds)[number]) + 1) % chatVoiceSpeeds.length],
    speedText,
    speedLabel: labels.playbackSpeed(speedText),
    /** The seek slider's ARIA (with `onSeek`). */
    slider: {
      role: "slider" as const,
      tabIndex: 0,
      "aria-label": labels.voicePosition,
      "aria-valuemin": 0,
      "aria-valuemax": 100,
      "aria-valuenow": Math.round(share * 100),
      "aria-valuetext": elapsed ? labels.voicePositionValue(elapsed, duration) : `${Math.round(share * 100)}%`,
      "data-seek": "true",
    },
    /** Business: the length, or where playback is while playing, and Ready to play / Playing. */
    meta: { duration: playing && elapsed ? `${elapsed} / ${duration}` : duration, status: playing ? labels.voicePlaying : labels.voiceReadyToPlay },
  };
}

/** Seek with the keys (APG slider): ←/→ and ↓/↑ 5 %, Page Up/Down 10 %, Home and End; null for any other key. */
export function chatVoiceSeekKey(key: string, share: number): number | null {
  const step = ({ ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05, PageUp: 0.1, PageDown: -0.1 } as Record<string, number>)[key];
  const next = key === "Home" ? 0 : key === "End" ? 1 : step === undefined ? null : share + step;
  return next === null ? null : clampShare(next);
}

/** Seek with the pointer: the share under it (from the right edge in a right-to-left page), or null on an empty box. */
export function chatVoiceSeekAt(wave: HTMLElement, clientX: number): number | null {
  const box = wave.getBoundingClientRect();
  if (!box.width) return null;
  const rtl = getComputedStyle(wave).direction === "rtl";
  const x = (clientX - box.left) / box.width;
  return clampShare(rtl ? 1 - x : x);
}

/** A photo grid: the first four tiles; the fourth names how many more there are ("+N"). */
export function chatPhotosModel<P extends { src: string; alt: string }>(photos: P[], labels: ZenLabels) {
  const shown = photos.slice(0, 4);
  const more = photos.length - shown.length;
  return {
    count: Math.min(photos.length, 4),
    tiles: shown.map((photo, index) => ({ photo, more: index === 3 && more > 0 ? more : 0, label: index === 3 && more > 0 ? labels.andMorePhotos(photo.alt, more) : photo.alt })),
  };
}

/* ── Reactions, read list ─────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * The reaction pill: the total (shown above 1), up to three emojis, its spoken summary, and whether it opens the
 * "Reactions" panel (it knows who reacted, or your own reaction).
 */
export function chatReactionsModel(reactions: ChatReaction[], mine: ChatReactionKind | undefined) {
  const total = reactions.reduce((sum, r) => sum + (r.count ?? r.by?.length ?? 1), 0);
  // English on purpose: the reaction kind ids ("heart", "lol"…) double as their spoken names.
  const label = reactions.map((r) => `${r.count ?? r.by?.length ?? 1} ${r.kind}`).join(", ");
  return { total, label, emojis: reactions.slice(0, 3).map((r) => ({ kind: r.kind, glyph: chatReactionGlyph(r.kind) })), opensPanel: reactions.some((r) => r.by?.length) || Boolean(mine) };
}

/** Figma Chat/Section/Read-List: the five most recent readers, and how many more ("+N" leads the row). */
export const chatReadListModel = <P extends ChatPerson>(people: P[]) => ({ shown: people.slice(0, 5), more: people.length > 5 ? people.length - 5 : 0 });

/* ── Composer, conversation row, avatar group ─────────────────────────────────────────────────────────────────────── */

/** The composer's default Leading-Actions (Figma Chat-Control, both devices): plus · mic · photo. */
export const chatComposerActions = (labels: ZenLabels): Array<{ icon: IconName; label: string }> => [
  { icon: "icon-plus-circle-line", label: labels.addAttachment }, { icon: "icon-microphone-line", label: labels.recordVoice }, { icon: "icon-image-line", label: labels.sendPhoto },
];

/** What a key in the composer's field does: Escape cancels the reply (when it can), Enter sends (Shift+Enter adds a line). */
export function chatComposerKey(event: ChatKeyEvent & { isComposing: boolean }, { canCancelReply }: { canCancelReply: boolean }): "cancel-reply" | "send" | null {
  if (event.key === "Escape" && canCancelReply) return "cancel-reply";
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) return "send";
  return null;
}

/** Figma State of the conversation preview: a text message, or a call entry. */
export type ChatConversationCall = "missed-audio" | "missed-video" | "incoming" | "outgoing" | "ongoing";

/** The preview's call icon, label (its ZenLabels key; `callLabel` overrides it) and tone. */
const callMeta: Record<ChatConversationCall, { icon: IconName | null; label: "previewMissedCall" | "previewAudioCall" | "previewOngoingCall"; tone: "negative" | "positive" | "neutral" }> = {
  "missed-audio": { icon: "icon-phone-x-solid", label: "previewMissedCall", tone: "negative" },
  "missed-video": { icon: "icon-video-recorder-x-solid", label: "previewMissedCall", tone: "negative" },
  incoming: { icon: "icon-phone-incoming-solid", label: "previewAudioCall", tone: "neutral" },
  outgoing: { icon: "icon-phone-outgoing-solid", label: "previewAudioCall", tone: "neutral" },
  ongoing: { icon: null, label: "previewOngoingCall", tone: "positive" },
};

/**
 * What a conversation row draws: the title's weight, the preview's text style and tone, the call's icon and label, and
 * the unread dot (text previews only).
 */
export function chatConversationModel({ call, unread, labels }: { call?: ChatConversationCall; unread: boolean; labels: ZenLabels }) {
  const meta = call ? callMeta[call] : null;
  const tone = meta ? (meta.tone === "negative" && !unread ? "neutral" : meta.tone) : unread ? "strong" : "neutral";
  const subtitleStyle = meta ? (unread || meta.tone === "positive" ? "Body/Small/Medium" : "Body/Small/Regular") : unread ? "Body/Small/Bold" : "Body/Small/Regular";
  return {
    titleStyle: (unread ? "Body/Base/Bold" : "Body/Base/Medium") as "Body/Base/Bold" | "Body/Base/Medium",
    subtitleStyle: subtitleStyle as "Body/Small/Medium" | "Body/Small/Regular" | "Body/Small/Bold",
    tone,
    call: meta ? { icon: meta.icon, label: labels[meta.label] } : null,
    unreadDot: unread && !meta,
  };
}

/** ChatAvatarGroup CSS / Figma keys (its `data-size` values). */
export const chatAvatarGroupSizes = ["large", "medium", "small"] as const;

/* ── Reply ────────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** What a reply quotes: text (2 lines), photo(s), file, call, voice or a deleted message. */
export type ChatReplyKind = "text" | "photo" | "file" | "call" | "voice" | "deleted";

export interface ChatReplyTarget {
  /** The original message's id (ChatMessage `id`), used to jump back to it. */
  id: string;
  /** Who sent the original. */
  author: string;
  /** The original was your own message ("You replied to yourself", "Replying to yourself"). */
  fromYou?: boolean;
  kind: ChatReplyKind;
  /** text: the message; other kinds: an optional caption shown instead of the default label. */
  text?: string;
  /** photo: the first photo (thumbnail) and how many were sent. */
  photo?: { src: string; alt: string };
  count?: number;
  /** file: name and kind (drives the Dock Icon, as in ChatFile). */
  fileName?: string;
  fileKind?: ChatFileKind;
  /** call: audio or video, and whether it was missed. */
  callType?: "audio" | "video";
  missed?: boolean;
  /** voice: duration label ("0:42"). */
  duration?: string;
}

/** The summary text of a reply preview (`chatReplySummary`); English by default. */
export interface ChatReplyLabels {
  /** One photo: "Photo". */
  replyPhoto: string;
  /** Several photos: "3 photos". */
  replyPhotos: (count: number) => string;
  /** A file sent without a name: "File". */
  replyFile: string;
  /** A call: "audio call", "Missed video call". */
  replyCall: (type: "audio" | "video", missed: boolean) => string;
  /** A voice message, with its duration when known: "Voice message · 0:42". */
  replyVoice: (duration?: string) => string;
  /** A deleted message: "Message unavailable". */
  replyUnavailable: string;
}

/** The English summary text: the `en` dictionary (ZenLabels has every ChatReplyLabels key). */
const englishReplyLabels: ChatReplyLabels = resolveZenLabels("en");

/**
 * What a reply shows for the original: a leading visual, a one-line summary, and an optional trailing thumbnail.
 * `labels` translates the summary text (all or some of ChatReplyLabels, e.g. `useZenLabels()`; English by default).
 */
export function chatReplySummary(target: ChatReplyTarget, labels?: Partial<ChatReplyLabels>): { icon?: IconName; text: string; thumb?: { src: string; alt: string }; file?: ChatFileKind } {
  const text = labels ? { ...englishReplyLabels, ...labels } : englishReplyLabels;
  switch (target.kind) {
    case "photo": {
      const n = target.count ?? 1;
      // The photo itself leads the preview; the image glyph is only a fallback when there is no thumbnail.
      return { icon: target.photo ? undefined : "icon-image-line", text: target.text ?? (n > 1 ? text.replyPhotos(n) : text.replyPhoto), thumb: target.photo };
    }
    case "file": return { file: target.fileKind ?? "other", text: target.fileName ?? text.replyFile };
    case "call": {
      const video = target.callType === "video";
      return { icon: target.missed ? (video ? "icon-video-recorder-off-line" : "icon-phone-x-line") : video ? "icon-video-recorder-line" : "icon-phone-line", text: text.replyCall(video ? "video" : "audio", Boolean(target.missed)) };
    }
    case "voice": return { icon: "icon-microphone-line", text: text.replyVoice(target.duration) };
    case "deleted": return { icon: "icon-slash-circle-01-line", text: text.replyUnavailable };
    default: return { text: target.text ?? "" };
  }
}

/**
 * The quote's caption: who replied to whom ("Ava replied to you", "You replied to yourself", "Bao replied to
 * themselves"). `side` is the reply's side; `replier` names who replied (others).
 */
export function chatReplyCaption(target: ChatReplyTarget, side: ChatSide, replier: string | undefined, labels: ZenLabels) {
  const who = side === "you" ? labels.you : replier ?? labels.they;
  const whom = target.fromYou ? (side === "you" ? labels.yourself : labels.youObject) : side === "others" && replier === target.author ? labels.themselves : target.author;
  return labels.repliedTo(who, whom);
}

/** Find the original message in the same thread, scroll to it and flash it. False when the thread has not rendered it
 * (older messages not loaded yet): the app's `onJumpToReply` loads it. */
export function jumpToChatMessage(from: HTMLElement | null, id: string): boolean {
  const scope = from?.closest(".zen-chat-thread") ?? document;
  const target = scope.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(id)}"]`);
  if (!target) return false;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  target.removeAttribute("data-flash");
  void target.offsetWidth; // restart the flash if the same message is jumped to twice
  target.setAttribute("data-flash", "true");
  window.setTimeout(() => target.removeAttribute("data-flash"), 1600);
  target.querySelector<HTMLElement>("[data-holdable], .zen-chat-message__content")?.focus({ preventScroll: true });
  return true;
}

/* ── Emoji panel ──────────────────────────────────────────────────────────────────────────────────────────────────── */

/** A compact, dependency-free emoji set for message reactions (name is the accessible label and the search key). */
export const chatEmojiSet: ReadonlyArray<{ emoji: string; name: string }> = [
  // English on purpose: each name is both the accessible name and the search key.
  { emoji: "😀", name: "grinning" }, { emoji: "😂", name: "tears of joy" }, { emoji: "🥹", name: "holding back tears" }, { emoji: "😍", name: "heart eyes" },
  { emoji: "🥰", name: "smiling with hearts" }, { emoji: "😘", name: "kiss" }, { emoji: "😎", name: "cool" }, { emoji: "🤩", name: "star struck" },
  { emoji: "🤔", name: "thinking" }, { emoji: "🙃", name: "upside down" }, { emoji: "😴", name: "sleeping" }, { emoji: "🤯", name: "mind blown" },
  { emoji: "😭", name: "crying" }, { emoji: "😱", name: "screaming" }, { emoji: "🥲", name: "smiling with tear" }, { emoji: "😬", name: "grimacing" },
  { emoji: "🙏", name: "thank you" }, { emoji: "👏", name: "clapping" }, { emoji: "🙌", name: "raising hands" }, { emoji: "👌", name: "ok hand" },
  { emoji: "✌️", name: "victory" }, { emoji: "🤝", name: "handshake" }, { emoji: "💪", name: "strong" }, { emoji: "👀", name: "eyes" },
  { emoji: "🔥", name: "fire" }, { emoji: "✨", name: "sparkles" }, { emoji: "🎉", name: "party" }, { emoji: "💯", name: "hundred" },
  { emoji: "✅", name: "check" }, { emoji: "❌", name: "cross" }, { emoji: "⭐", name: "star" }, { emoji: "💡", name: "idea" },
  { emoji: "🚀", name: "rocket" }, { emoji: "🏆", name: "trophy" }, { emoji: "☕", name: "coffee" }, { emoji: "🍕", name: "pizza" },
  { emoji: "💜", name: "purple heart" }, { emoji: "💙", name: "blue heart" }, { emoji: "💚", name: "green heart" }, { emoji: "🖤", name: "black heart" },
];

/** The emoji panel's search: by name, or the emoji itself. */
export const filterChatEmoji = (query: string) => {
  const q = query.trim().toLowerCase();
  return q ? chatEmojiSet.filter((item) => item.name.includes(q) || item.emoji === q) : chatEmojiSet;
};

/** The emoji grid's columns (Arrow Up / Down move a row). */
const CHAT_EMOJI_COLUMNS = 8;

/** The cell a key moves to in the emoji grid (arrows, Home, End), or undefined for any other key. */
export function chatEmojiGridTarget(key: string, index: number, count: number): number | undefined {
  const next = ({ ArrowRight: index + 1, ArrowLeft: index - 1, ArrowDown: index + CHAT_EMOJI_COLUMNS, ArrowUp: index - CHAT_EMOJI_COLUMNS, Home: 0, End: count - 1 } as Record<string, number>)[key];
  return next === undefined ? undefined : Math.max(0, Math.min(count - 1, next));
}

/* ── Who reacted ──────────────────────────────────────────────────────────────────────────────────────────────────── */

/** One row of the reactors list: a person and their reaction (your own is the "You" row). */
export type ChatReactorRow = { key: string; person: ChatPerson; kind: ChatReactionKind; you?: boolean };

/**
 * Who reacted: your own reaction first ("You"), then everyone in `by`; the emoji kinds in order of first appearance
 * (a tab each once there are two), and each kind's count.
 */
export function chatReactorsModel(reactions: ChatReaction[], mine: ChatReactionKind | undefined, you: string) {
  const rows: ChatReactorRow[] = [
    ...(mine ? [{ key: "you", person: { name: you }, kind: mine, you: true }] : []),
    ...reactions.flatMap((reaction) => (reaction.by ?? []).map((person, index) => ({ key: `${reaction.kind}-${person.name}-${index}`, person, kind: reaction.kind }))),
  ];
  const kinds = [...new Set(rows.map((row) => row.kind))];
  return { rows, kinds, count: (kind: ChatReactionKind) => rows.filter((row) => row.kind === kind).length, shown: (tab: string) => (tab === "all" ? rows : rows.filter((row) => row.kind === tab)) };
}
