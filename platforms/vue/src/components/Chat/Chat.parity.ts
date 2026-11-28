import type { ParitySpec } from "../../../parity";

/*
 * Chat (React: components/Chat). The playground (PlatformMobilePlaygrounds ChatPlayground): a thread with a date divider,
 * messages from Ava and from you, a PDF file card, and the composer under it. Everything that opens (the hold layer,
 * the hover toolbar's React / More popovers, the reactors panel, the emoji panel) is portalled and renders nothing on the
 * server: those cases prove the closed state and the trigger; the open state is compared in the browser
 * (tests/vue-behaviour/scenarios/chat.tsx).
 */
const noop = () => {};
const photo = "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2032%2032%22%2F%3E";
const ava = { name: "Ava Chen", src: photo };
const bao = { name: "Nguyen Van Bao" };
const lan = { name: "Lan", theme: "accent" };
const people = (count: number) => Array.from({ length: count }, (_, index) => ({ name: `Person ${index + 1} Doe` }));

const textTarget = { id: "m1", author: "Ava Chen", kind: "text", text: "Can you send the brand file before the review tomorrow morning?" };
const targets = {
  deleted: { id: "m2", author: "Ava Chen", kind: "deleted" },
  photo: { id: "m3", author: "Ava Chen", kind: "photo", photo: { src: photo, alt: "Moodboard" } },
  photos: { id: "m4", author: "Ava Chen", kind: "photo", count: 3 },
  file: { id: "m5", author: "Ava Chen", kind: "file", fileName: "ZenDS-brand.pdf", fileKind: "pdf" },
  fileNoName: { id: "m6", author: "Ava Chen", kind: "file" },
  call: { id: "m7", author: "Ava Chen", kind: "call", callType: "video", missed: true },
  audioCall: { id: "m8", author: "Ava Chen", kind: "call" },
  voice: { id: "m9", author: "Ava Chen", kind: "voice", duration: "0:42" },
  fromYou: { id: "m10", author: "You", fromYou: true, kind: "text", text: "On my way" },
};
const holdActions = [
  { id: "reply", label: "Reply", icon: "icon-reply-solid" },
  { id: "forward", label: "Forward", icon: "icon-share-01-solid" },
  { id: "copy", label: "Copy", icon: "icon-copy-solid" },
  { id: "delete", label: "Delete", icon: "icon-trash-solid", destructive: true },
  { id: "more", label: "More", icon: "icon-dots-horizontal-line" },
];
const photos = (count: number) => Array.from({ length: count }, (_, index) => ({ src: photo, alt: `Photo ${index + 1}` }));
const glyph = (kind: string) => ({ heart: "❤️", like: "👍" } as Record<string, string>)[kind] ?? kind;

export default {
  ChatMessage: {
    base: { side: "others", author: ava, children: "Are we still on for the review at 10?" },
    cases: [
      { side: "you", author: undefined, time: "20:32", status: "Seen", $label: "you: time and status under the bubble" },
      { domain: "business", time: "20:30", $label: "business: the time inside the bubble" },
      { domain: "business", time: "20:30", status: "Seen", side: "you", $label: "business you: only the status under it" },
      { time: { $: "time", children: "20:30" }, status: { $: "strong", children: "Seen" }, $label: "time and status as nodes" },
      { showName: true, $label: "the author's name above the bubble" },
      { showName: true, side: "you", $label: "no name on your own messages" },
      { showName: true, replyTo: textTarget, $label: "a reply drops the name line" },
      { continued: true, $label: "a continued run hides the avatar" },
      { author: bao, $label: "initials without a photo" },
      { author: lan, $label: "one-word name with a theme" },
      { author: undefined, $label: "no author: an empty avatar box" },
      { side: "you", failed: true, onRetry: noop, $label: "not delivered with Retry" },
      { side: "you", failed: true, status: "Sent", $label: "failed replaces the status, no Retry without onRetry" },
      { reactions: [{ kind: "heart", count: 2 }, { kind: "like" }], $label: "a reaction pill" },
      { reactions: [{ kind: "heart", by: [ava, bao] }], reaction: "heart", onReact: noop, $label: "reactions with people: a pill button" },
      { reactions: [], $label: "an empty reaction list" },
      { seenBy: [ava, bao], side: "you", $label: "seen by two" },
      { seenBy: people(7), side: "you", $label: "seen by seven: +2" },
      { id: "m42", "data-testid": "message", class: "row", $label: "id, data and class" },
      { replyTo: textTarget, $label: "a reply to a text" },
      { replyTo: targets.deleted, side: "you", $label: "a reply to a deleted message" },
      { replyTo: targets.photo, onJumpToReply: noop, $label: "a reply to a photo with onJumpToReply" },
      { replyTo: targets.fromYou, author: ava, $label: "a reply to your own message" },
      { holdActions, onHoldAction: noop, $label: "hold actions: the bubble opens the hold layer" },
      { reaction: "like", onReact: noop, $label: "onReact alone makes the bubble holdable" },
      { reaction: "like", onReact: noop, onMoreReactions: noop, holdActions, $label: "react, more reactions and actions" },
      { holdActions: [], $label: "an empty action list is not holdable" },
      { children: { $: "ChatFile", kind: "pdf", name: "ZenDS-brand.pdf", size: "13,6 MB" }, $label: "a file card" },
      { domain: "business", time: "20:33", children: { $: "ChatFile", kind: "doc", name: "Brief.docx", size: "1 MB" }, $label: "business file: the time beside the size" },
      { domain: "business", time: "20:33", children: { $: "ChatFile", kind: "sheet", name: "Numbers.xlsx" }, $label: "business file without a size" },
      { children: { $: "ChatCall", state: "in-missed", onAction: noop }, onReact: noop, holdActions, $label: "a call card takes no reactions" },
      { domain: "business", time: "09:12", children: { $: "ChatCall", state: "in-missed", onAction: noop }, $label: "business missed call: Call back" },
      { domain: "business", time: "09:12", children: { $: "ChatCall", state: "out-missed", type: "video", onAction: noop }, $label: "business: they missed yours" },
      { domain: "business", time: "09:12", children: { $: "ChatCall", state: "in-call", detail: "12 min", onAction: noop }, $label: "business answered call: no action" },
      { children: { $: "ChatPhotos", photos: photos(5) }, onReact: noop, $label: "photos" },
      { domain: "business", time: "11:02", children: { $: "ChatPhotos", photos: photos(2) }, $label: "business photos: a card with the time" },
      { domain: "business", children: { $: "ChatPhotos", photos: photos(1) }, $label: "business photos without a time" },
      { children: { $: "ChatVoice", duration: "0:32" }, $label: "a voice message" },
      { domain: "business", time: "08:00", children: { $: "ChatVoice", duration: "0:32", elapsed: "0:12", playing: true }, $label: "business voice: playing" },
      { domain: "business", children: { $: "ChatVoice", duration: "0:32", side: "you" }, side: "you", $label: "business voice, ready to play" },
      { children: 42, $label: "a number is text" },
      { children: { $: "p", children: "Custom" }, $label: "custom content as it is" },
    ],
  },
  ChatBubble: {
    base: { side: "others", children: "Hello" },
    cases: [
      { side: "you", time: "20:30", $label: "a time inside" },
      { domain: "business", time: { $: "time", children: "20:30" }, $label: "time as a node" },
      { time: "", $label: "an empty time draws nothing" },
      { children: { $: "em", children: "Hi" } },
      { "data-testid": "bubble", class: "dropped", id: "dropped" },
    ],
  },
  ChatFile: {
    // The playground's file card.
    base: { kind: "pdf", name: "ZenDS-brand.pdf", size: "13,6 MB" },
    cases: [
      { href: "/files/brand.pdf", $label: "a download link" },
      { onOpen: noop, $label: "a button that opens it" },
      { size: undefined, $label: "no size" },
      { size: { $: "span", children: "2 pages" }, $label: "size as a node" },
      { "data-testid": "file", class: "dropped" },
    ],
  },
  ChatCall: {
    cases: [
      { onAction: noop, $label: "Call back" },
      { state: "in-missed", onAction: noop, $label: "missed: Call back (red)" },
      { state: "out-missed", onAction: noop, type: "video", $label: "they missed yours: Call again" },
      { state: "out-call", detail: "4 min" },
      { detail: { $: "span", children: "12 min" }, $label: "detail as a node" },
      { onAction: noop, actionLabel: "Ring again" },
      { type: "video", state: "in-missed" },
      { "data-testid": "call", class: "dropped" },
    ],
  },
  ChatVoice: {
    base: { duration: "0:32" },
    cases: [
      { elapsed: "0:12", progress: 0.4, playing: true, $label: "playing at 40%" },
      { progress: 2, $label: "progress is clamped" },
      { progress: -1 },
      { onSeek: noop, progress: 0.5, $label: "seek: a slider" },
      { onSeek: noop, elapsed: "0:08", progress: 0.25, $label: "seek: the value reads elapsed of duration" },
      { onSpeedChange: noop, speed: 1.5, $label: "the speed button" },
      { speed: 2, $label: "the speed as text" },
      { onPlayingChange: noop },
      { levels: [0.2, 0.8, 1.4, -0.1], progress: 0.5, $label: "own levels, clamped" },
      { side: "you", playing: true },
      { "data-testid": "voice", class: "dropped" },
    ],
  },
  ChatPhotos: {
    base: { photos: photos(1) },
    cases: [
      { photos: photos(2) },
      { photos: photos(3) },
      { photos: photos(4) },
      { photos: photos(7), $label: "seven: +3 on the fourth" },
      { onOpen: noop, photos: photos(2) },
      { "data-testid": "photos", class: "dropped" },
    ],
  },
  ChatReactions: {
    base: { reactions: [{ kind: "heart", count: 2 }, { kind: "like" }] },
    cases: [
      { reactions: [{ kind: "like" }], $label: "one reaction: no total" },
      { reactions: [{ kind: "heart", count: 3 }, { kind: "lol" }, { kind: "sad" }, { kind: "angry" }], $label: "up to three emojis" },
      { reactions: [{ kind: "🎉", count: 2 }], $label: "an emoji from the panel" },
      { reactions: [{ kind: "heart", by: [ava, bao] }, { kind: "like", by: [lan] }], $label: "who reacted: a button" },
      { reactions: [{ kind: "heart" }], mine: "heart", onRemoveMine: noop, $label: "your own reaction: a button" },
      { reactions: [{ kind: "heart", by: [ava] }], device: "desktop", side: "you" },
      { "data-testid": "reactions", class: "dropped" },
      { reactions: [{ kind: "heart", by: [ava] }], "data-testid": "reactions", $label: "data on the button" },
    ],
  },
  ChatReactionPicker: {
    base: { onValueChange: noop },
    cases: [
      { value: "heart", $label: "heart pressed" },
      { value: "🎉", $label: "a panel emoji: an extra pressed button" },
      { label: "React to Ava's message" },
      { onMore: noop },
      { "data-testid": "picker", class: "dropped" },
    ],
  },
  ChatEmojiPicker: {
    base: { onPick: noop, onBack: noop },
    cases: [
      { value: "🔥", $label: "fire pressed" },
      { label: "Pick an emoji" },
      { "data-testid": "emoji", class: "dropped" },
    ],
  },
  ChatReadList: {
    base: { people: [ava, bao] },
    cases: [
      { people: [lan] },
      { people: people(5), $label: "five: no badge" },
      { people: people(8), $label: "eight: +3" },
      { "data-testid": "read", class: "dropped" },
    ],
  },
  ChatDateDivider: {
    base: { children: "Today" },
    cases: [
      { children: { $: "time", children: "Sat 17:55" } },
      { "data-testid": "divider", class: "dropped" },
    ],
  },
  ChatReplyQuote: {
    base: { target: textTarget, side: "others", replier: "Nguyen Van Bao" },
    cases: [
      { side: "you", $label: "you replied" },
      { replier: undefined, $label: "they replied" },
      { replier: "Ava Chen", $label: "replied to themselves" },
      { target: targets.fromYou, $label: "replied to you" },
      { target: targets.fromYou, side: "you", $label: "you replied to yourself" },
      { target: targets.deleted, $label: "deleted: plain text" },
      { target: targets.photo },
      { target: targets.photos },
      { target: { ...targets.photos, text: "Our trip" }, $label: "photos with a caption" },
      { target: targets.file },
      { target: targets.fileNoName },
      { target: targets.call },
      { target: targets.audioCall },
      { target: targets.voice },
      { target: { id: "m11", author: "Ava", kind: "voice" }, $label: "voice without a duration" },
      { target: { id: "m12", author: "Ava", kind: "text" }, $label: "text without text" },
      { onJump: noop },
      { "data-testid": "quote", class: "dropped" },
    ],
  },
  ChatComposerReply: {
    base: { target: textTarget, onCancel: noop },
    cases: [
      { onCancel: undefined, $label: "no cancel button without onCancel" },
      { target: targets.fromYou, $label: "replying to yourself" },
      { target: targets.file, $label: "a file: the Small dock icon" },
      { target: targets.photo },
      { target: targets.deleted },
      { "data-testid": "reply", class: "dropped" },
    ],
  },
  ChatComposer: {
    // The playground's composer: the default actions, the emoji button and the 👍 quick action.
    base: { onSend: noop, onEmoji: noop },
    // Their type names IconName, so the matrix would pass an icon name as the whole list: the cases set them.
    skip: ["actions", "quickAction"],
    cases: [
      { placeholder: "Message Ava", label: "Message to Ava" },
      { actions: [{ icon: "icon-plus-circle-line", label: "Attach", onClick: noop }], $label: "own actions" },
      { actions: [], $label: "no leading actions" },
      { quickAction: { icon: "icon-star-01-solid", label: "Send a heart", onClick: noop }, $label: "own quick action" },
      { disabled: true },
      { device: "desktop", disabled: true, $label: "desktop disabled" },
      { device: "desktop", actions: [{ icon: "icon-image-line", label: "Photo" }], quickAction: { icon: "icon-star-01-solid", label: "Heart" } },
      { replyTo: textTarget, onCancelReply: noop, $label: "replying: the bar with ×" },
      { replyTo: targets.fromYou, $label: "replying without onCancelReply" },
      { replyTo: targets.voice, device: "desktop", onCancelReply: noop },
      { "data-testid": "composer", class: "chat-composer", id: "dropped" },
    ],
  },
  ChatThread: {
    // The playground's thread: a date divider, Ava's message and yours.
    base: {
      children: [
        { $: "ChatDateDivider", children: "Today" },
        { $: "ChatMessage", side: "others", author: ava, children: "Are we still on for the review at 10?" },
        { $: "ChatMessage", side: "you", time: "20:32", status: "Seen", children: "Yes, see you there" },
      ],
    },
    cases: [
      { "aria-label": "Chat with Ava" },
      {
        device: "desktop",
        children: [
          { $: "ChatMessage", side: "others", author: ava, holdActions, onHoldAction: noop, reaction: "heart", onReact: noop, children: "Text with the hover toolbar" },
          { $: "ChatMessage", side: "you", holdActions: holdActions.slice(0, 1), children: "Only Reply: no React, no More" },
          { $: "ChatMessage", side: "you", onReact: noop, reactions: [{ kind: "like", by: [ava] }], reaction: "like", children: "Only React" },
          { $: "ChatMessage", side: "others", author: ava, holdActions, onReact: noop, children: { $: "ChatPhotos", photos: photos(2) } },
          { $: "ChatMessage", side: "others", author: ava, holdActions, onReact: noop, children: { $: "ChatCall", state: "in-call" } },
          { $: "ChatMessage", side: "you", holdActions, children: { $: "ChatFile", name: "Brief.docx", kind: "doc" } },
        ],
        $label: "desktop: the hover toolbars and the bubble's menu keys",
      },
      {
        device: "mobile",
        children: [{ $: "ChatMessage", side: "others", author: ava, holdActions, onReact: noop, children: "Hold me" }],
        $label: "mobile: hold to react",
      },
      { children: { $: "p", children: "No messages" } },
      { "data-testid": "thread", class: "thread", id: "dropped" },
    ],
  },
  ChatConversationItem: {
    base: { person: ava, time: "20:30", preview: "See you tomorrow" },
    cases: [
      { unread: true, $label: "unread: bold and a dot" },
      { online: true },
      { person: bao, $label: "initials without a photo" },
      { group: [ava, bao], online: true, $label: "a group: two avatars" },
      { group: [], $label: "an empty group: one avatar" },
      { call: "missed-audio", unread: true, $label: "missed and unread: Negative" },
      { call: "missed-video", callLabel: "Missed video call" },
      { call: "ongoing", callLabel: { $: "strong", children: "On a call" } },
      { call: "incoming", unread: true },
      { preview: { $: "em", children: "Typing…" }, time: { $: "time", children: "Now" }, $label: "preview and time as nodes" },
      { selected: true },
      { selected: false },
      { onClick: noop, $label: "a button row" },
      { "data-testid": "convo", class: "dropped" },
    ],
  },
  ChatAvatarGroup: {
    base: { people: [ava, bao] },
    cases: [
      { online: true },
      { people: [lan], $label: "one person" },
      { people: [ava, bao, lan], $label: "only the first two" },
      { class: "group", "data-testid": "group", id: "dropped" },
    ],
  },
  ChatReactorsPanel: {
    // Closed and open, mobile and desktop: the panel is portalled (desktop) or a Bottom Sheet (mobile), so the server
    // renders nothing either way.
    base: { reactions: [{ kind: "heart", by: [ava, bao] }], glyph, device: "desktop", side: "others", open: false, onOpenChange: noop, anchorRef: { current: null } },
    cases: [
      { open: true, $label: "open on desktop" },
      { open: true, device: "mobile", mine: "like", onRemoveMine: noop, $label: "open on mobile" },
    ],
  },
} satisfies ParitySpec;
