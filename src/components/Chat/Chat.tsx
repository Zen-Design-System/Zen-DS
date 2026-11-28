import { createContext, isValidElement, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactElement, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import { Avatar } from "../Avatar";
import { Badge } from "../Badge";
import { Button, IconButton } from "../Button";
import { DockIcon } from "../DockIcon";
import { Icon, type IconName } from "../Icon";
import { ListItem } from "../ListItem";
import { Popover } from "../Popover";
import { ZenPortal } from "../Portal";
import { useModal } from "../Dialog/Dialog";
import { TopNavigationActionButton } from "../TopNavigation";
import { useIconTooltip } from "../Tooltip";
import { scaleKey } from "../_shared/scale";
import { renderIcon } from "../_shared/icon";
import { useZenLabels } from "../_shared/zen-context";
import { ChatComposerReply, ChatReplyQuote } from "./ChatReply";
import {
  chatAvatarGroupSizes, chatAvatarOf, chatCallModel, chatComposerActions, chatComposerKey, chatConversationModel, chatFileBackground, chatFileIcon, chatFileTheme, chatHoldPlacement, chatHoverIcon,
  chatHoverToolbar, chatOpensMenu, chatPhotosModel, chatPickerExtra, chatPillKeepsKey, chatReactionEmojis, chatReactionGlyph, chatReactionOrder, chatReactionsModel, chatReadListModel,
  chatVoiceModel, chatVoiceSeekAt, chatVoiceSeekKey, localizeChatHoldActions, CHAT_HOLD_INITIAL_FOCUS, CHAT_HOLD_MS, CHAT_HOLD_SLOP, CHAT_PICKER_FOCUS,
  type ChatCallState, type ChatConversationCall, type ChatDomain, type ChatFileKind, type ChatHoverKind, type ChatHoverMenu, type ChatPerson, type ChatReaction, type ChatReactionKind, type ChatReplyTarget, type ChatSide,
} from "./model";
import { createChatThreadPinState, pinChatThread, type ChatThreadPinState } from "./thread";
import { ChatReactorsPanel } from "./ChatReactors";
import { typographyStyles } from "../../tokens/typography.generated";
import { ChatEmojiPicker } from "./ChatEmojiPicker";
import "./chat.css";
import "../Icon/core";
import { useNested, type NestedOverrides } from "../_shared/nested";
import { useMergedRefs } from "../_shared/merge-refs";
import { dataAttributes } from "../_shared/data-attributes";

export { chatReactionEmojis, chatReactionGlyph, chatReactionOrder, type ChatCallState, type ChatConversationCall, type ChatDomain, type ChatFileKind, type ChatPerson, type ChatQuickReaction, type ChatReaction, type ChatReactionKind, type ChatSide } from "./model";

export interface ChatMessageProps {
  side: ChatSide;
  domain?: ChatDomain;
  /** Others: who sent it (the avatar — the photo, or first + last name initials without `src` — and, when `showName`, the name above the bubble). */
  author?: ChatPerson;
  /** Show the author's name above the bubble (Figma Name; group chats). */
  showName?: boolean;
  /** Hide the avatar but keep its space (follow-up messages in a run). */
  continued?: boolean;
  /** Business: inside the bubble (Caption/Regular). Social: under the bubble. */
  time?: ReactNode;
  /** Figma Sent: a status line under your last message ("Sent", "Seen"). */
  status?: ReactNode;
  /** Your message could not be sent: a Negative "Not delivered" line with a Retry action replaces the status. */
  failed?: boolean;
  onRetry?: () => void;
  reactions?: ChatReaction[];
  /** Figma Chat/Section/Read-List: people who have seen the message. */
  seenBy?: ChatPerson[];
  /** Figma Bubble-*-Content: plain text is wrapped in a text bubble; pass ChatFile / ChatCall / ChatPhotos as-is. */
  children: ReactNode;
  /** Message id (→ data-message-id): lets a reply's quote jump back to this message. */
  id?: string;
  /** This message replies to another: a quote of the original sits above the bubble (ChatReplyQuote). */
  replyTo?: ChatReplyTarget;
  /** Pressing the quote; defaults to scrolling to `[data-message-id]` in the same thread and flashing it. The default finds
   * only messages the thread has rendered: a thread that loads older messages on demand passes this to load the original
   * and then scroll to it. The quote of a deleted message (`replyTo.kind` "deleted") is not pressable. */
  onJumpToReply?: (id: string) => void;
  /**
   * Hold to react (Figma Chat/Bubble/Focused/*, mobile): a long press, right-click, or Shift+F10 / the Menu key on the focused
   * message opens a blurred layer with the Reaction-Bar above the bubble and these actions below it (Popover/Default).
   * On desktop (ChatThread device="desktop") the same actions live in the Hover toolbar; right-click / Shift+F10 opens its More menu.
   * Use `chatHoldActions` for the Figma sets: their built-in labels show in the ZenProvider locale, your own labels as written.
   */
  holdActions?: ChatHoldAction[];
  onHoldAction?: (id: string) => void;
  /** Your reaction to this message (selected in the Reaction-Bar); `onReact` enables the bar. */
  reaction?: ChatReactionKind;
  onReact?: (kind: ChatReactionKind | undefined) => void;
  /** Reaction-Bar "+": open a full emoji picker. */
  onMoreReactions?: () => void;
  className?: string;
  /** Figma instance overrides: props of the author avatar it draws, by layer (`{ Avatar: { theme: "accent" } }`). Written by Zen Studio;
   *  app code sets author. */
  overrides?: NestedOverrides;
  /** Ref to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

export interface ChatHoldAction {
  id: string;
  /** Menu text. The built-in actions' English labels (chatHoldActions) show in the ZenProvider locale. */
  label: string;
  /** An icon name ("icon-reply-solid") or your own icon element. */
  icon: IconName | ReactElement;
  destructive?: boolean;
}

/**
 * Figma hold menus (`chatHoldActions`: text from others · your text · a file · a call) and the set for a message
 * (`chatHoldActionsFor`). The labels are English; ChatMessage shows them in the ZenProvider locale.
 */
export { chatHoldActions, chatHoldActionsFor } from "./model";

const isText = (node: ReactNode) => typeof node === "string" || typeof node === "number";

/** The message a file / call / photo card sits in: Business cards take its time inside (Figma Footed). */
const ChatMessageContext = createContext<{ domain: ChatDomain; time?: ReactNode }>({ domain: "social" });
/** Set by ChatThread: desktop threads add the hover toolbar beside each bubble (mobile keeps hold-to-react only). */
const ChatDeviceContext = createContext<"mobile" | "desktop">("mobile");

function ChatHoverActions({ kind, side, reaction, onReact, onMoreReactions, actions = [], onAction, open: openProp, onOpenChange, fromBubble = false, onReturnFocus }: {
  kind: ChatHoverKind; side: ChatSide; reaction?: ChatReactionKind; onReact?: (kind: ChatReactionKind | undefined) => void; onMoreReactions?: () => void;
  actions?: ChatHoldAction[]; onAction?: (id: string) => void;
  /** Controlled menu (ChatMessage opens "more" on a desktop right-click / Shift+F10). */
  open?: ChatHoverMenu; onOpenChange?: (open: ChatHoverMenu) => void;
  /** Opened from the bubble with the keyboard: focus moves into the menu and Escape hands it back via `onReturnFocus`. */
  fromBubble?: boolean; onReturnFocus?: () => void;
}) {
  const t = useZenLabels();
  const reactRef = useRef<HTMLButtonElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const [ownOpen, setOwnOpen] = useState<ChatHoverMenu>(null);
  // Opened with Enter / Space on its toolbar button (a click with detail 0): the list takes focus, as the bubble's does.
  const [fromKeys, setFromKeys] = useState(false);
  // The Reaction-Bar takes focus once per opening (the chosen emoji, else the first). Popover merges refs with an inline
  // callback, so this one is called again on every render: focusing each time pulled focus back from the emoji the reader
  // had tabbed to (2026-10-02). Each opening mounts a new surface node, so focus only a node not seen before.
  const pickerNode = useRef<HTMLDivElement | null>(null);
  const focusPicker = useCallback((node: HTMLDivElement | null) => {
    if (!node || node === pickerNode.current) return;
    pickerNode.current = node;
    node.querySelector<HTMLElement>(CHAT_PICKER_FOCUS)?.focus({ preventScroll: true });
  }, []);
  const requested = openProp !== undefined ? openProp : ownOpen;
  const setOpen = (next: ChatHoverMenu) => { if (openProp === undefined) setOwnOpen(next); onOpenChange?.(next); };
  // The buttons in reading order, the More list (the hold actions the row doesn't already show) and the open menu.
  const toolbar = chatHoverToolbar({ kind, side, canReact: Boolean(onReact), actions, requested });
  if (!toolbar) return null;
  const { order, menu, open } = toolbar;
  const label = (id: string) => toolbar.label(id, t);
  // Closing a menu (Escape, outside click, a pick) hands focus back to its trigger unless the user moved it somewhere else.
  const close = (trigger: { current: HTMLButtonElement | null }) => {
    setOpen(null);
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (active && active !== document.body && document.contains(active)) return;
      if (fromBubble && onReturnFocus) onReturnFocus(); else trigger.current?.focus({ preventScroll: true });
    });
  };
  return (
    // Stop pointer/key events here: the bubble underneath listens for long-press / Enter to open the hold layer.
    <div className="zen-chat-message__hover" role="toolbar" aria-label={t.messageActions} data-side={side} data-open={open ? "true" : undefined}
      onPointerDown={(event) => event.stopPropagation()} onContextMenu={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        // That also keeps Escape from the Popover's document listener, so Escape on the button of an open menu closes it
        // here (focus stays on the button). Escape inside the portalled menu is the menu's own.
        if (event.key === "Escape" && open && event.currentTarget.contains(event.target as Node)) { event.preventDefault(); close(open === "react" ? reactRef : moreRef); }
      }}>
      {order.map((id) => (
        // zen-allow-secondary: Figma Chat Hover toolbar = Button/Icon-Flat Small Secondary. zen-allow-filter-button: React / More open message menus, not filters.
        <IconButton key={id} ref={id === "react" ? reactRef : id === "more" ? moreRef : undefined} appearance="flat" level="secondary" size="sm" aria-label={label(id)}
          aria-haspopup={toolbar.opensMenu(id) ? "listbox" : undefined} aria-expanded={toolbar.opensMenu(id) ? open === id : undefined}
          onClick={(event) => { if (toolbar.opensMenu(id)) { setFromKeys(event.detail === 0); setOpen(open === id ? null : id); } else onAction?.(id); }}
          icon={<Icon name={chatHoverIcon[id]} />} />
      ))}
      {/* Both menus are portalled to the page's overlay layer so they always sit above the thread: inline, they shared the
          message's stacking order and the next hovered/focused message (z-index 4) painted over them. */}
      {open === "react" ? (
        // Only the Figma Chat/Reaction-Bar shows: the Popover supplies anchoring and outside-click dismissal, its chrome is
        // stripped (zen-chat-message__hover-popover), exactly like the Reaction-Bar in the mobile hold layer.
        <ZenPortal><Popover open onOpenChange={(next) => { if (!next) close(reactRef); }} anchorRef={reactRef} align={side === "you" ? "end" : "start"} aria-label={t.react} className="zen-chat-message__hover-popover"
          ref={focusPicker}
          onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(null); if (fromBubble && onReturnFocus) onReturnFocus(); else reactRef.current?.focus(); } }}>
          <ChatReactionPicker value={reaction} label={t.reactToMessage} onValueChange={(next) => { onReact?.(next); setOpen(null); reactRef.current?.focus(); }} onMore={onMoreReactions ? () => { setOpen(null); onMoreReactions(); } : undefined} />
        </Popover></ZenPortal>
      ) : null}
      {open === "more" && menu.length ? (
        <ZenPortal><Popover className="zen-chat-message__menu-popover" open onOpenChange={(next) => { if (!next) close(moreRef); }} anchorRef={moreRef} align={side === "you" ? "end" : "start"} label={t.messageActions} autoFocus={fromBubble || fromKeys}
          onKeyDown={(event) => { if (event.key === "Escape" && fromBubble && onReturnFocus) { event.preventDefault(); event.stopPropagation(); setOpen(null); onReturnFocus(); } }}
          items={menu.map((action) => ({ id: action.id, label: action.label, leading: renderIcon(action.icon) }))}
          onSelect={(item) => { onAction?.(item.id); close(moreRef); }} /></ZenPortal>
      ) : null}
    </div>
  );
}

const chatHoverKind = (children: ReactNode): ChatHoverKind =>
  isText(children) ? "text" : isValidElement(children) && children.type === ChatPhotos ? "photo" : isValidElement(children) && children.type === ChatCall ? "call" : "file";

/** Figma Chat/Conversation/Bubble (6349:64085): avatar (others) + bubble + reactions, with time / status / read list under it. */
export function ChatMessage({ side, domain = "social", author, showName = false, continued = false, time, status, failed = false, onRetry, reactions, seenBy, children, holdActions: holdActionsProp, onHoldAction, reaction, onReact, onMoreReactions, id, replyTo, onJumpToReply, className, overrides, ref, ...rest }: ChatMessageProps) {
  const t = useZenLabels();
  const nest = useNested(overrides);
  const device = useContext(ChatDeviceContext);
  // The built-in actions (chatHoldActions) follow the locale; labels the app wrote itself are shown as they are.
  const holdActions = holdActionsProp && localizeChatHoldActions(holdActionsProp, t.holdActions);
  // A call bubble takes no reactions: its hold layer and hover toolbar show only the actions popover.
  const kind = chatHoverKind(children);
  const reactable = kind === "call" ? undefined : onReact;
  const actionable = Boolean(holdActions?.length || reactable);
  // Hold to react (Chat/Mobile/Bubble/Overlay) is mobile only. Desktop uses the Hover toolbar; a right-click, Shift+F10,
  // the Menu key or Enter on the focused bubble opens the toolbar's More menu instead — and the text stays selectable.
  const hold = useChatHold(actionable && device !== "desktop");
  const [hoverMenu, setHoverMenu] = useState<ChatHoverMenu>(null);
  const [menuFromKeys, setMenuFromKeys] = useState(false);
  const desktopMenu = device === "desktop" && actionable ? {
    tabIndex: 0,
    // Opens the toolbar's More list (a Popover listbox), so it announces a listbox.
    "aria-haspopup": "listbox" as const,
    "aria-expanded": hoverMenu !== null,
    "aria-keyshortcuts": "Shift+F10",
    "data-menu": "true",
    onContextMenu: (event: { preventDefault: () => void }) => { event.preventDefault(); setMenuFromKeys(false); setHoverMenu("more"); },
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) return;
      if (chatOpensMenu(event)) { event.preventDefault(); setMenuFromKeys(true); setHoverMenu("more"); }
    },
  } : {};
  // Only the bubble's own keys (above) open a menu that hands focus back to the bubble. What the toolbar opens or closes
  // (the React / More buttons, Escape, a pick, an outside click) comes through here and returns focus to its button: the
  // flag used to stick after one keyboard opening, so every later React / More menu sent focus to the bubble.
  const changeHoverMenu = (next: ChatHoverMenu) => { setMenuFromKeys(false); setHoverMenu(next); };
  const bubble = isText(children)
    ? <ChatBubble side={side} domain={domain} time={domain === "business" ? time : undefined}>{children}</ChatBubble>
    : <ChatMessageContext.Provider value={{ domain, time: domain === "business" ? time : undefined }}>{children}</ChatMessageContext.Provider>;
  return (
    <div {...dataAttributes(rest)} ref={ref} data-message-id={id} className={["zen-chat-message", className].filter(Boolean).join(" ")} data-side={side} data-domain={domain} data-reacted={reactions?.length ? "true" : undefined} data-continued={continued ? "true" : undefined} data-failed={failed ? "true" : undefined}>
      {side === "others" ? (
        <div className="zen-chat-message__avatar" aria-hidden={continued || undefined}>
          {/* No photo: the name's initials, which Avatar cuts to one letter at XSmall (small avatars show one; user,
              2026-10-13). */}
          {!continued && author ? nest("Avatar", <Avatar size="xsmall" theme={chatAvatarOf(author).theme} background="subtle" src={author.src} alt={author.name}>{chatAvatarOf(author).initials}</Avatar>) : null}
        </div>
      ) : null}
      <div className="zen-chat-message__stack">
        {/* A reply's caption ("Chi replied to Bao") already names the sender, so the name line is dropped (Messenger). */}
        {showName && author && side === "others" && !replyTo ? <span className={`zen-chat-message__name ${typographyStyles["Body/Small/Regular"]}`}>{author.name}</span> : null}
        {replyTo ? <ChatReplyQuote target={replyTo} side={side} replier={author?.name} onJump={onJumpToReply} /> : null}
        <div ref={hold.ref} className="zen-chat-message__content" data-holdable={hold.enabled ? "true" : undefined} data-holding={hold.pressing ? "true" : undefined} {...hold.triggerProps} {...desktopMenu}>
          {bubble}
          {reactions?.length ? <ChatReactions reactions={reactions} mine={reaction} onRemoveMine={reactable ? () => reactable(undefined) : undefined} side={side} device={device} /> : null}
          {device === "desktop" && (holdActions?.length || reactable) ? <ChatHoverActions kind={kind} side={side} reaction={reaction} onReact={reactable} onMoreReactions={onMoreReactions} actions={holdActions} onAction={onHoldAction} open={hoverMenu} onOpenChange={changeHoverMenu} fromBubble={menuFromKeys} onReturnFocus={() => hold.ref.current?.focus()} /> : null}
        </div>
        {hold.open ? (
          <ChatHoldLayer anchor={hold.ref.current} side={side} onClose={hold.close} reaction={reaction} onReact={reactable} onMoreReactions={reactable ? onMoreReactions : undefined} actions={holdActions} onAction={onHoldAction}>
            {bubble}
          </ChatHoldLayer>
        ) : null}
        {failed ? (
          <span className={`zen-chat-message__meta zen-chat-message__failed ${typographyStyles["Caption/Medium"]}`} role="status">
            <Icon name="icon-alert-circle-solid" size="xs" decorative />{t.notDelivered}
            {onRetry ? <button type="button" className="zen-chat-message__retry" onClick={onRetry}>{t.retry}</button> : null}
          </span>
        ) : (domain === "social" && time) || status ? <span className={`zen-chat-message__meta ${typographyStyles["Caption/Regular"]}`}>{[domain === "social" ? time : null, status].filter(Boolean).map((part, index) => <span key={index}>{part}</span>)}</span> : null}
        {seenBy?.length ? <ChatReadList people={seenBy} /> : null}
      </div>
    </div>
  );
}

/** Long press (450ms, cancelled by moving > 8px), right-click, or Shift+F10 / ContextMenu / Enter on the focused bubble. */
function useChatHold(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pressing, setPressing] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const cancel = () => { window.clearTimeout(timer.current); start.current = null; setPressing(false); };
  const triggerProps = enabled ? {
    tabIndex: 0,
    // Opens the hold layer: a modal dialog (Reaction-Bar + actions).
    "aria-haspopup": "dialog" as const,
    "aria-expanded": open,
    "aria-keyshortcuts": "Shift+F10",
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      fired.current = false; start.current = { x: event.clientX, y: event.clientY }; setPressing(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => { fired.current = true; setPressing(false); setOpen(true); }, CHAT_HOLD_MS);
    },
    onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => { if (start.current && Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) > CHAT_HOLD_SLOP) cancel(); },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    // A long press must not also trigger the card underneath (open file, call back).
    onClickCapture: (event: { preventDefault: () => void; stopPropagation: () => void }) => { if (fired.current) { event.preventDefault(); event.stopPropagation(); fired.current = false; } },
    onContextMenu: (event: { preventDefault: () => void }) => { event.preventDefault(); cancel(); setOpen(true); },
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) return;
      if (chatOpensMenu(event, true)) { event.preventDefault(); setOpen(true); }
    },
  } : {};
  return { ref, enabled, open, pressing, close: () => setOpen(false), triggerProps };
}

/**
 * Figma Chat/Bubble/Focused (6182:56277 · 57953 · 57708) on Chat/Mobile/Bubble/Overlay: the whole screen dims
 * (Background/Overlay at 25%) and blurs (Figma 100 → CSS 50px); the pressed bubble stays in place with the Reaction-Bar
 * 8px above it and a 240px Popover/Default menu 8px below, aligned to its side and kept inside the screen.
 * It renders into the nearest `[data-zen-overlay-root]` (a device frame) or the page portal; focus is trapped and returns.
 */
function ChatHoldLayer({ anchor, side, onClose, reaction, onReact, onMoreReactions, actions, onAction, children }: {
  anchor: HTMLElement | null; side: ChatSide; onClose: () => void; reaction?: ChatReactionKind; onReact?: (kind: ChatReactionKind | undefined) => void;
  onMoreReactions?: () => void; actions?: ChatHoldAction[]; onAction?: (id: string) => void; children: ReactNode;
}) {
  const t = useZenLabels();
  const panelRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const root = anchor?.closest<HTMLElement>("[data-zen-overlay-root]") ?? null;
  const [place, setPlace] = useState<CSSProperties>({ visibility: "hidden" });
  useModal(true, panelRef, true, (next) => { if (!next) onClose(); }, CHAT_HOLD_INITIAL_FOCUS);
  // Inside a container root (device frame) blur the app itself: backdrop-filter skips layers that composite on their own
  // (blurred bars, glass bubbles), so Figma's full-screen blur is applied as a filter on the root's other children.
  useLayoutEffect(() => {
    if (!root) return undefined;
    root.dataset.zenHolding = "true";
    return () => { delete root.dataset.zenHolding; };
  }, [root]);
  useLayoutEffect(() => {
    const stack = stackRef.current;
    if (!anchor || !stack) return undefined;
    // Re-place whenever the stack changes size (the "+" emoji panel is taller than the bar), so it never leaves the screen.
    const place = () => setPlace(chatHoldPlacement(anchor, stack, root, side) as CSSProperties);
    place();
    const observer = new ResizeObserver(place);
    observer.observe(stack);
    return () => observer.disconnect();
  }, [anchor, root, side]);
  // The layer owns dismissal (backdrop tap, Escape via useModal); the menu Popover must not close it on outside pointer-downs,
  // or pressing the Reaction-Bar (outside the menu) would unmount the layer before the click lands.
  const choose = (id: string) => { onAction?.(id); onClose(); };
  const layer = (
    <div className="zen-chat-hold" data-contained={root ? "true" : undefined} onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={panelRef} className="zen-chat-hold__panel" role="dialog" aria-modal="true" aria-label={t.messageActions} tabIndex={-1}>
        <div ref={stackRef} className="zen-chat-hold__stack" data-side={side} style={place}>
          {onReact ? <div className="zen-chat-hold__bar"><ChatReactionPicker value={reaction} onValueChange={(kind) => { onReact(kind); onClose(); }} label={t.reactToMessage} onMore={onMoreReactions ? () => { onMoreReactions(); onClose(); } : undefined} /></div> : null}
          <div className="zen-chat-hold__bubble" inert aria-hidden="true">{children}</div>
          {actions?.length ? (
            <Popover className="zen-chat-hold__menu" open aria-label={t.messageActions}
              items={actions.map((action) => ({
                id: action.id,
                theme: "icon" as const,
                label: action.destructive ? <span className="zen-chat-hold__danger">{action.label}</span> : action.label,
                leading: renderIcon(action.icon, { className: action.destructive ? "zen-chat-hold__danger" : undefined }),
              }))}
              onSelect={(item) => choose(item.id)} />
          ) : null}
        </div>
      </div>
    </div>
  );
  if (typeof document === "undefined") return null;
  return root ? createPortal(layer, root) : <ZenPortal>{layer}</ZenPortal>;
}

/** Figma Chat/Bubble/Text-You · Text-Others: padding 12 (+4 text inset), Body/Base/Regular; the tail corner is 4px. */
export function ChatBubble({ side, domain = "social", time, children, ref, ...rest }: { side: ChatSide; domain?: ChatDomain; time?: ReactNode; children: ReactNode; /** Ref to the root `<div>`. */ ref?: Ref<HTMLDivElement> }) {
  return (
    <div {...dataAttributes(rest)} ref={ref} className="zen-chat-bubble" data-side={side} data-domain={domain}>
      <p className={`zen-chat-bubble__text ${typographyStyles["Body/Base/Regular"]}`}>{children}</p>
      {time ? <span className={`zen-chat-bubble__time ${typographyStyles["Caption/Regular"]}`}>{time}</span> : null}
    </div>
  );
}

/** Size line; Business adds the message time on its right (Figma Footed: Body/Small + Caption/Regular). */
function ChatCardFooter({ detail, time }: { detail?: ReactNode; time?: ReactNode }) {
  if (!time) return detail ? <span className={`zen-chat-file__size ${typographyStyles["Body/Small/Regular"]}`}>{detail}</span> : null;
  return (
    <span className="zen-chat-file__footer">
      {detail ? <span className={`zen-chat-file__size ${typographyStyles["Body/Small/Regular"]}`}>{detail}</span> : null}
      <span className={`zen-chat-file__time ${typographyStyles["Caption/Regular"]}`}>{time}</span>
    </span>
  );
}

/**
 * Figma Chat/Bubble/File (6182:57708): 220 wide, padding 12; a Small Dock-Icon by type (Doc blue · PDF red · Sheet green Solid,
 * Others Neutral Subtle) + a 32px text column: name (Body/Base/Bold) and size (Body/Small/Regular). In a Business message the
 * card is Bubble-Chat-Others-Business (radius 16) and the time sits beside the size. In the mobile (and Popular) type scale
 * the text column hugs its 24 + 20 lines (min Image-Size/Small) instead of Figma's fixed 32px box, so they keep the 12px inset.
 */
export function ChatFile({ side = "others", kind = "other", name, size, href, onOpen, overrides, ref, ...rest }: { side?: ChatSide; kind?: ChatFileKind; name: string; size?: ReactNode; href?: string; onOpen?: () => void; /** Figma instance overrides of its Dock Icon (`{ Icon: { theme: "blue" } }`), written by Zen Studio. */ overrides?: NestedOverrides; /** Ref to the root element: the `<a>` with `href`, else the `<button>`. */ ref?: Ref<HTMLAnchorElement | HTMLButtonElement> }) {
  const nest = useNested(overrides);
  const { domain, time } = useContext(ChatMessageContext);
  const body = (
    <>
      {nest("Icon", <DockIcon size="small" theme={chatFileTheme[kind]} background={chatFileBackground(kind)} icon={chatFileIcon[kind]} />)}
      <span className="zen-chat-file__text">
        <span className={`zen-chat-file__name ${typographyStyles["Body/Base/Bold"]}`}>{name}</span>
        <ChatCardFooter detail={size} time={time} />
      </span>
    </>
  );
  return href
    ? <a {...dataAttributes(rest)} ref={ref as Ref<HTMLAnchorElement>} className="zen-chat-card zen-chat-file" data-side={side} data-domain={domain} href={href} download>{body}</a>
    : <button {...dataAttributes(rest)} ref={ref as Ref<HTMLButtonElement>} type="button" className="zen-chat-card zen-chat-file" data-side={side} data-domain={domain} onClick={onOpen}>{body}</button>;
}

/**
 * Figma Chat/Bubble/Call (6349:59813): 220 wide, padding 8; a 40px row (padding 4, gap 8) of a Small Dock-Icon with the
 * solid call glyph (Red Solid only for an incoming missed call, else Neutral Subtle) + title/duration, then a full-width
 * Small action: Social = Button/Overlay Inverse; Business = Button/Flat Primary, on missed calls only (the card is
 * Bubble-Chat-Others-Business, radius 16, and the time sits beside the duration). Never a Secondary button.
 * Without an action (a ringing call, an answered Business call) the text column hugs its lines (min Image-Size/Small 32)
 * instead of Figma's fixed 32px box, so the text keeps the 12px a text bubble keeps below its last line (Padding/XSmall 8 +
 * the row's Padding/2XSmall 4) in every typography mode. With an action the 32px box stays in Figma's 20/16 scale and hugs
 * in the mobile (and Popular) type scale, so the lines never spill toward the action.
 */
export function ChatCall({ side = "others", type = "audio", state = "in-call", detail, actionLabel, onAction, overrides, ref, ...rest }: { side?: ChatSide; type?: "audio" | "video"; state?: ChatCallState; detail?: ReactNode; /** The action's text (the locale's Call back / Call again / Send voice message by default). */ actionLabel?: string; onAction?: () => void; /** Figma instance overrides of its Dock Icon and action (`{ Action: { level: "primary" } }`), written by Zen Studio. */ overrides?: NestedOverrides; /** Ref to the root `<div>`. */ ref?: Ref<HTMLDivElement> }) {
  const t = useZenLabels();
  const nest = useNested(overrides);
  const { domain, time } = useContext(ChatMessageContext);
  // The Dock Icon (Red Solid only for an incoming missed call), the title, and the action (Business: missed calls only).
  const { icon, title, action, showAction } = chatCallModel({ type, state, domain, hasAction: Boolean(onAction), labels: t });
  return (
    <div {...dataAttributes(rest)} ref={ref} className="zen-chat-card zen-chat-call" data-side={side} data-domain={domain} data-action={showAction ? "true" : undefined}>
      <div className="zen-chat-call__row">
        {nest("Icon", <DockIcon size="small" theme={icon.theme} background={icon.background} icon={icon.icon} />)}
        <span className="zen-chat-file__text">
          <span className={`zen-chat-file__name ${typographyStyles["Body/Base/Bold"]}`}>{title}</span>
          <ChatCardFooter detail={detail} time={time} />
        </span>
      </div>
      {showAction ? (
        // zen-allow-small-full-width: Figma Chat/Bubble/Call — the Small action FILLs the 220px card (204px Social, 216px Business).
        nest("Action", <Button appearance={domain === "business" ? "flat" : "overlay"} level={domain === "business" ? "primary" : "inverse"} size="sm" className="zen-chat-call__action" onClick={onAction}>
          {actionLabel ?? action}
        </Button>)
      ) : null}
    </div>
  );
}

/** Playback speeds a voice message steps through (the "1×" button). */
export { chatVoiceSpeeds } from "./model";

export type ChatVoiceProps = {
  side?: ChatSide;
  /** The message's length ("0:32"). */
  duration: string;
  /** Where playback is ("0:12"): Business shows "0:12 / 0:32" while playing. */
  elapsed?: string;
  /** The share already played, 0–1: those bars are full strength, the rest 30%. */
  progress?: number;
  /** Figma State: Playing (the control pauses) or Idle (it plays). Your audio element drives it. */
  playing?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  /** Playback speed (1, 1.5, 2); the "1×" button steps to the next one. Without `onSpeedChange` it is shown, not a button. */
  speed?: number;
  onSpeedChange?: (speed: number) => void;
  /** The message's sound levels, 0–1 each (Figma draws 34). */
  levels?: readonly number[];
  /** Seek: with it the waveform is a slider (voice review C3) — a tap or drag on it, ←/→ (5 %), Home and End give the
   *  new share played, 0–1; set `progress` (and your audio's position) from it. Its value reads `elapsed` of `duration`. */
  onSeek?: (progress: number) => void;
  /** Figma instance overrides: props of the play button it draws, by layer (`{ Play: { level: "accent" } }`). Written by Zen Studio;
   *  app code sets playing. */
  overrides?: NestedOverrides;
  /** Ref to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
};

/**
 * Figma Chat/Bubble/Voice (15084:80205): a 288-wide bubble (Spacing/Padding/Small, Spacing/Gap/XSmall, Corner-Radius/Large)
 * — Others on Background/Neutral/Subtle (Business: Bubble-Chat-Others-Business), You on Bubble-Chat-You — with a 32px
 * playback row: the Small play / pause control (Others: Button/Icon-Main Surface, Business Tertiary; You: Button/Icon-Overlay
 * Inverse), the waveform (3px bars, Spacing/Gap/3XSmall; the played share full strength, the rest 30%) and the speed in
 * Label/Small/Medium. Business adds a Caption/Regular line: the length (or where playback is), Ready to play / Playing
 * and the time. Hover and the reaction pill come from ChatMessage, as on every bubble.
 */
export function ChatVoice({ side = "others", duration, elapsed, progress = 0, playing = false, onPlayingChange, speed = 1, onSpeedChange, levels, onSeek, overrides, ref, ...rest }: ChatVoiceProps) {
  const t = useZenLabels();
  const nest = useNested(overrides);
  const { domain, time } = useContext(ChatMessageContext);
  // The bars (the played share full strength), the control, the speed, the slider's ARIA and the Business line.
  const voice = chatVoiceModel({ progress, levels, playing, speed, elapsed, duration, labels: t });
  // Seek (APG slider): the share under the pointer (from the right edge in a right-to-left page), or a keyboard step.
  const seekAt = (event: ReactPointerEvent<HTMLSpanElement>) => {
    const next = chatVoiceSeekAt(event.currentTarget, event.clientX);
    if (next !== null) onSeek?.(next);
  };
  const seekKey = (event: KeyboardEvent<HTMLSpanElement>) => {
    const next = chatVoiceSeekKey(event.key, voice.share);
    if (next === null) return;
    event.preventDefault();
    onSeek?.(next);
  };
  const seek = onSeek ? {
    ...voice.slider,
    onKeyDown: seekKey,
    onPointerDown: (event: ReactPointerEvent<HTMLSpanElement>) => { event.currentTarget.setPointerCapture?.(event.pointerId); seekAt(event); },
    onPointerMove: (event: ReactPointerEvent<HTMLSpanElement>) => { if (event.currentTarget.hasPointerCapture?.(event.pointerId)) seekAt(event); },
  } : { "aria-hidden": true as const };
  const business = domain === "business";
  const control = {
    icon: voice.control.icon,
    "aria-label": voice.control.label,
    size: "sm" as const,
    tooltip: false as const,
    onClick: () => onPlayingChange?.(!playing),
  };
  const { next, speedText } = voice;
  return (
    <div {...dataAttributes(rest)} ref={ref} className="zen-chat-voice" data-side={side} data-domain={domain} data-playing={playing || undefined}>
      <div className="zen-chat-voice__playback">
        {side === "you"
          ? nest("Play", <IconButton appearance="overlay" level="inverse" {...control} />)
          : nest("Play", <IconButton appearance="main" level={business ? "tertiary" : "surface"} {...control} />)}
        <span className="zen-chat-voice__wave" {...seek}>
          {voice.bars.map((bar, index) => (
            // zen-allow-inline-style: each bar's height is the message's sound level (a data value, not a token).
            <span key={index} className="zen-chat-voice__bar" data-played={bar.played || undefined} style={{ height: bar.height }} />
          ))}
        </span>
        {onSpeedChange
          ? <button type="button" className={`zen-chat-voice__speed ${typographyStyles["Label/Small/Medium"]}`} aria-label={voice.speedLabel} onClick={() => onSpeedChange(next)}>{speedText}</button>
          : <span className={`zen-chat-voice__speed ${typographyStyles["Label/Small/Medium"]}`} aria-label={voice.speedLabel}>{speedText}</span>}
      </div>
      {business ? (
        <div className={`zen-chat-voice__meta ${typographyStyles["Caption/Regular"]}`}>
          <span className="zen-chat-voice__duration">{voice.meta.duration}</span>
          <span className="zen-chat-voice__status">{voice.meta.status}</span>
          {time ? <span className="zen-chat-voice__time">{time}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Figma Chat/Photo/Grid-Slot (6347:52935): 1 · 2 · 3 · 4+ photos as radius-16 tiles in a 260 (Mobile) / 400 (Desktop) square;
 * the 4th tile shows "+N" (Heading/2 on Background/Overlay). Business wraps the grid in a Surface card (padding 12, radius 24)
 * with the time under it (Figma Chat/Bubble/Photo-*, Domain=Business).
 */
export function ChatPhotos({ side = "others", photos, onOpen, ref, ...rest }: { side?: ChatSide; photos: { src: string; alt: string }[]; onOpen?: (index: number) => void; /** Ref to the root `<div>` (the grid, or the Business card around it). */ ref?: Ref<HTMLDivElement> }) {
  const t = useZenLabels();
  const { domain, time } = useContext(ChatMessageContext);
  // The first four tiles; the fourth names how many more there are ("+N").
  const { count, tiles } = chatPhotosModel(photos, t);
  const grid = (
    <div {...dataAttributes(rest)} ref={domain !== "business" ? ref : undefined} className="zen-chat-photos" data-side={side} data-count={count}>
      {tiles.map(({ photo, more, label }, index) => (
        <button key={index} type="button" className="zen-chat-photos__tile" onClick={() => onOpen?.(index)} aria-label={label}>
          <img src={photo.src} alt="" />
          {more ? <span className={`zen-chat-photos__more ${typographyStyles["Heading/2"]}`} aria-hidden="true">+{more}</span> : null}
        </button>
      ))}
    </div>
  );
  if (domain !== "business") return grid;
  return (
    <div {...dataAttributes(rest)} ref={ref} className="zen-chat-card zen-chat-photo-card" data-side={side} data-domain={domain}>
      {grid}
      {time ? <span className={`zen-chat-photo-card__time ${typographyStyles["Body/Small/Regular"]}`}>{time}</span> : null}
    </div>
  );
}

/** Figma Chat/Reaction/Status (6263:67242): a Surface pill (count + up to 3 emojis) overlapping the bubble's bottom edge. */
/**
 * Figma Chat/Reaction/Status: the pill on a bubble (total + up to 3 emojis). When it knows who reacted (`by`, or your
 * own `mine`), it is a button that opens the "Reactions" panel (ChatReactorsPanel): tabs by emoji and the people.
 * It stops pointer/key events so pressing it never starts the message's hold-to-react.
 */
export function ChatReactions({ reactions, mine, onRemoveMine, side = "others", device = "mobile", ref, ...rest }: { reactions: ChatReaction[]; mine?: ChatReactionKind; onRemoveMine?: () => void; side?: ChatSide; device?: "mobile" | "desktop"; /** Ref to the pill: a `<button>` when it opens the reactors panel, else a `<span>`. */ ref?: Ref<HTMLButtonElement | HTMLSpanElement> }) {
  const t = useZenLabels();
  const [open, setOpen] = useState(false);
  const pillRef = useRef<HTMLButtonElement>(null);
  const pillRefs = useMergedRefs<HTMLButtonElement>(pillRef, ref as Ref<HTMLButtonElement> | undefined);
  // The total, up to three emojis, the spoken summary, and whether the pill opens the reactors panel.
  const { total, label, emojis, opensPanel } = chatReactionsModel(reactions, mine);
  const content = (
    <>
      {total > 1 ? <span className={typographyStyles["Body/Small/Regular"]}>{total}</span> : null}
      <span className="zen-chat-reactions__emojis" aria-hidden="true">{emojis.map((emoji) => <span key={emoji.kind}>{emoji.glyph}</span>)}</span>
    </>
  );
  if (!opensPanel) {
    return <span {...dataAttributes(rest)} ref={ref as Ref<HTMLSpanElement> | undefined} className="zen-chat-reactions" role="img" aria-label={t.reactionsSummary(label)}>{content}</span>;
  }
  return (
    <>
      <button {...dataAttributes(rest)} ref={pillRefs} type="button" className="zen-chat-reactions" aria-label={t.showWhoReacted(label)} aria-haspopup="dialog" aria-expanded={open}
        onPointerDown={(event) => event.stopPropagation()} onContextMenu={(event) => event.stopPropagation()}
        // Keys that would open the hold layer stay on the pill; Escape still reaches the panel to close it.
        onKeyDown={(event) => { if (chatPillKeepsKey(event)) event.stopPropagation(); }}
        onClick={(event) => { event.stopPropagation(); setOpen((was) => !was); }}>
        {content}
      </button>
      <ChatReactorsPanel reactions={reactions} mine={mine} onRemoveMine={onRemoveMine} glyph={chatReactionGlyph} device={device} side={side} open={open} onOpenChange={setOpen} anchorRef={pillRef} />
    </>
  );
}

// Figma Chat/Reaction/Emoji/Interactive (6101:61682): six 28px emojis (chatReactionOrder); Selected sits on a 36px Active/Neutral/Subtle circle.
export function ChatReactionPicker({ value, onValueChange, label: labelProp, onMore, ref, ...rest }: { value?: ChatReactionKind; onValueChange: (kind: ChatReactionKind | undefined) => void; /** Accessible name of the bar; defaults to the locale's "React". */ label?: string; /** Figma Reaction-Bar "+": replace the built-in emoji panel with your own full picker. */ onMore?: () => void; /** Ref to the root `<div>` (the bar, or the emoji panel while it is open). */ ref?: Ref<HTMLDivElement> }) {
  const t = useZenLabels();
  const label = labelProp ?? t.react;
  // Figma Chat/Reaction-Bar always ends with "+" (Button/Icon-Main Small Tertiary); without `onMore` it opens the built-in panel.
  const [more, setMore] = useState(false);
  const extra = chatPickerExtra(value);
  if (more) return <ChatEmojiPicker {...dataAttributes(rest)} ref={ref} value={value} onPick={(emoji) => { setMore(false); onValueChange(emoji === value ? undefined : emoji); }} onBack={() => setMore(false)} />;
  return (
    <div {...dataAttributes(rest)} ref={ref} className="zen-chat-picker" role="group" aria-label={label}>
      {chatReactionOrder.map((kind) => (
        // English on purpose: the kind id ("heart", "lol"…) is the emoji's accessible name.
        <button key={kind} type="button" className="zen-chat-picker__emoji" aria-label={kind} aria-pressed={value === kind} onClick={() => onValueChange(value === kind ? undefined : kind)}>
          {chatReactionEmojis[kind]}
        </button>
      ))}
      {extra ? <button type="button" className="zen-chat-picker__emoji" aria-label={t.removeItem(extra)} aria-pressed onClick={() => onValueChange(undefined)}>{extra}</button> : null}
      {/* zen-allow-filter-button: "+" opens the emoji panel (Figma Reaction-Bar), not a filter. */}
      <IconButton appearance="main" level="tertiary" size="sm" aria-label={t.moreReactions} aria-haspopup="dialog" onClick={() => (onMore ? onMore() : setMore(true))} icon={<Icon name="icon-plus-line" />} />
    </div>
  );
}

/** Figma Chat/Section/Read-List (6101:61545): 20px avatars (gap 4); more than 5 shows "+N". */
export function ChatReadList({ people, ref, ...rest }: { people: ChatPerson[]; /** Ref to the root `<span>`. */ ref?: Ref<HTMLSpanElement> }) {
  const t = useZenLabels();
  const { shown, more } = chatReadListModel(people);
  return (
    <span {...dataAttributes(rest)} ref={ref} className="zen-chat-read" role="img" aria-label={t.seenBy(people.map((p) => p.name).join(", "))}>
      {/* Figma Seen by=5+: a "+N" pill leads the row, then the five most recent readers. */}
      {more ? <Badge size="small" theme="neutral" background="subtle" leadingIcon={false}>+{more}</Badge> : null}
      {shown.map((person) => <Avatar key={person.name} size="2xsmall" theme={chatAvatarOf(person).theme} background="subtle" src={person.src} alt="">{chatAvatarOf(person).initials}</Avatar>)}
    </span>
  );
}

/** Figma Chat/Section Time (7042:24411): a centred Caption/Regular Neutral/Light time stamp between runs ("Sat 17:55") — no rules. */
export function ChatDateDivider({ children, ref, ...rest }: { children: ReactNode; /** Ref to the root `<div>`. */ ref?: Ref<HTMLDivElement> }) {
  return <div {...dataAttributes(rest)} ref={ref} className={`zen-chat-date ${typographyStyles["Caption/Regular"]}`} role="separator">{children}</div>;
}

/** Scrollable thread: messages from different people get 16px, a run from one person 4px. */
/**
 * Opens at the latest message and stays pinned to the bottom when new messages arrive — unless the reader has scrolled up
 * (more than 48px from the bottom), in which case their position is kept. It pins again whenever the messages change size
 * after the first layout (a ResizeObserver on the thread and its messages: web fonts settling, photos decoding, a reaction
 * row appearing) and once `document.fonts.ready` resolves, so a thread never opens a few pixels above its last message.
 */
export function ChatThread({ children, device = "mobile", "aria-label": ariaLabelProp, className, ref: refProp, ...rest }: { children: ReactNode; /** Figma Device: text caps at 220 (Mobile) / 516 (Desktop), photo grids at 260 / 400. */ device?: "mobile" | "desktop"; /** Accessible name of the thread; defaults to the locale's "Messages". */ "aria-label"?: string; className?: string; /** Ref to the root `<div>` (role="log"). */ ref?: Ref<HTMLDivElement> }) {
  const t = useZenLabels();
  const ariaLabel = ariaLabelProp ?? t.messages;
  const ref = useRef<HTMLDivElement>(null);
  const threadRefs = useMergedRefs<HTMLDivElement>(ref, refProp);
  // The reader's input, position and the messages seen outlive the effect below, which re-runs whenever the messages change.
  const pin = useRef<ChatThreadPinState | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    pin.current ??= createChatThreadPinState();
    return pinChatThread(el, pin.current);
  }, [children]);
  return <ChatDeviceContext.Provider value={device}><div {...dataAttributes(rest)} ref={threadRefs} className={["zen-chat-thread", className].filter(Boolean).join(" ")} data-device={device} role="log" aria-label={ariaLabel} aria-live="polite">{children}</div></ChatDeviceContext.Provider>;
}

export interface ChatComposerProps {
  onSend: (text: string) => void;
  /** Figma placeholder "Aa" (the locale's `composerPlaceholder` by default). */
  placeholder?: string;
  /** Accessible name of the field (the placeholder is not a label); the locale's "Message" by default. */
  label?: string;
  /** The emoji button inside the field. */
  onEmoji?: () => void;
  /** Figma Leading-Actions (plus · mic · photo; only plus while typing): Nav-Action/Icon-Flat 44px on mobile, Button/Icon-Flat Medium 40px on desktop. `icon`: an icon name or an element. */
  actions?: { icon: IconName | ReactElement; label: string; onClick?: () => void }[];
  /** Figma Trailing-Actions when the field is empty: by default a 👍 "Send a like" that sends "👍" through `onSend`. While typing it becomes Send. `icon`: an icon name or an element. */
  quickAction?: { icon: IconName | ReactElement; label: string; onClick?: () => void };
  device?: "mobile" | "desktop";
  disabled?: boolean;
  /**
   * Replying to a message: a "Replying to …" bar above the field (× or Escape cancels). Attach it to what you send.
   * Setting it (or switching to another message) moves focus into the field, so Reply leaves the caret ready to type;
   * a composer that mounts with a reply already set does not take focus.
   */
  replyTo?: ChatReplyTarget;
  onCancelReply?: () => void;
  className?: string;
  /** Figma instance overrides: props of the desktop action and Send buttons it draws, by layer (`{ Send: { level: "accent" }, "Action[Record voice]": { level: "secondary" } }`). Written by Zen Studio;
   *  app code sets actions / quickAction. */
  overrides?: NestedOverrides;
  /** Ref to the root `<form>`. */
  ref?: Ref<HTMLFormElement>;
}

/**
 * Figma Chat-Control (6182:56819): Surface bar, padding 8, gap 8. Actions are flat Neutral/Strongest icons — Mobile
 * Nav-Action/Icon-Flat 44px (icon 24), Desktop Button/Icon-Flat Medium 40px (icon 20). The pill field is
 * Input/Background/Default + Effect/Input with Body/Base/Medium text ("Aa" in Placeholder); State=Focused only adds the
 * Accent caret, the field itself does not change. The trailing quick action becomes Send while typing (same flat style).
 */
export function ChatComposer({ onSend, placeholder: placeholderProp, label: labelProp, actions, quickAction: quickActionProp, onEmoji, device = "mobile", disabled = false, replyTo, onCancelReply, className, overrides, ref, ...rest }: ChatComposerProps) {
  const t = useZenLabels();
  const nest = useNested(overrides);
  const placeholder = placeholderProp ?? t.composerPlaceholder;
  const label = labelProp ?? t.message;
  // The default 👍 sends a like through onSend, so a composer that keeps it has no dead button.
  const quickAction = quickActionProp ?? { icon: "icon-thumbs-up-line" as IconName, label: t.sendLike, onClick: () => onSend("👍") };
  const [text, setText] = useState("");
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  // Reply moves focus into the field. A passive effect on purpose: it runs after the unmount cleanups of the same commit,
  // so it wins over the hold layer / More menu handing focus back to the message they were opened from.
  const replyId = replyTo?.id;
  const lastReplyId = useRef(replyId);
  useEffect(() => {
    const previous = lastReplyId.current;
    lastReplyId.current = replyId;
    if (replyId === undefined || replyId === previous || disabled) return;
    fieldRef.current?.focus();
  }, [replyId, disabled]);
  // Figma Chat-Control (both devices): plus · mic · photo; while typing only plus stays so the field can grow.
  const leading = actions ?? chatComposerActions(t);
  const typing = text.trim().length > 0;
  const submit = (event?: FormEvent) => { event?.preventDefault(); if (!typing) return; onSend(text.trim()); setText(""); };
  const sendTip = useIconTooltip(t.send);
  // Desktop: Button/Icon-Flat Medium (40/20, its own 1s name tooltip); mobile: the 44px Nav-Action.
  const action = (item: { icon: IconName | ReactElement; label: string; onClick?: () => void }) => device === "desktop"
    ? nest("Action", <IconButton key={item.label} appearance="flat" level="primary" size="md" icon={renderIcon(item.icon)} aria-label={item.label} onClick={item.onClick} disabled={disabled} />, item.label)
    : <TopNavigationActionButton key={item.label} action={{ ...item, disabled }} variant="flat-chat" />;
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const key = chatComposerKey({ key: event.key, shiftKey: event.shiftKey, isComposing: event.nativeEvent.isComposing }, { canCancelReply: Boolean(replyTo && onCancelReply) });
    if (key === "cancel-reply") { event.preventDefault(); onCancelReply?.(); } else if (key === "send") { event.preventDefault(); submit(); }
  };
  return (
    <form {...dataAttributes(rest)} ref={ref} className={["zen-chat-composer", className].filter(Boolean).join(" ")} data-device={device} data-typing={typing ? "true" : undefined} data-replying={replyTo ? "true" : undefined} onSubmit={submit}>
      {replyTo ? <ChatComposerReply target={replyTo} onCancel={onCancelReply} /> : null}
      {/* While typing the extra actions fold away so the field can grow (Figma State=Typing). */}
      <div className="zen-chat-composer__leading">
        {(typing ? leading.slice(0, 1) : leading).map(action)}
      </div>
      <div className="zen-chat-composer__field">
        <textarea ref={fieldRef} aria-label={label} className={typographyStyles["Body/Base/Medium"]} rows={1} value={text} placeholder={placeholder} disabled={disabled} onChange={(event) => setText(event.target.value)} onKeyDown={onKeyDown} />
        {/* Figma: a flat emoji action sits inside the field's trailing edge. */}
        {action({ icon: "icon-face-smile-line", label: t.addEmoji, onClick: onEmoji })}
      </div>
      <div className="zen-chat-composer__trailing">
        {!typing
          ? action(quickAction)
          : device === "desktop"
            ? nest("Send", <IconButton type="submit" className="zen-chat-composer__send" appearance="flat" level="primary" size="md" icon={<Icon name="icon-send-03-line" />} aria-label={t.send} disabled={disabled} />)
            : <><button {...sendTip.bind()} type="submit" className="zen-top-nav__action zen-chat-composer__send" data-style="flat-chat" aria-label={t.send} disabled={disabled}><Icon name="icon-send-03-line" decorative /></button>{sendTip.tooltip}</>}
      </div>
    </form>
  );
}

export interface ChatConversationItemProps {
  person: ChatPerson;
  /** A group conversation shows two overlapping avatars (Figma Chat/Avatar-Group). */
  group?: ChatPerson[];
  /** Last message (State=Text). Ignored when `call` is set. */
  preview?: ReactNode;
  /** Last activity was a call (State=Audio Missed Call · Video Missed Call · Audio In/Out-Call · Ongoing-Call). */
  call?: ChatConversationCall;
  /** Override the call label (the locale's "Missed call", "Audio call", "Ongoing call…"). */
  callLabel?: ReactNode;
  time: ReactNode;
  unread?: boolean;
  online?: boolean;
  selected?: boolean;
  onClick?: () => void;
  /** Figma instance overrides: props of the avatar it draws, by layer (`{ Avatar: { theme: "accent" } }`). Written by Zen Studio;
   *  app code sets person / group. */
  overrides?: NestedOverrides;
  /** Ref to the root element (the ListItem's row). */
  ref?: Ref<HTMLElement>;
}

/** Figma Chat/Avatar-Group (6340:46191): two overlapping photo avatars on the diagonal — Medium 40px frame with 28px
 *  avatars (conversation list), Small 32px with 20px avatars (compact rows, thread headers). Decorative: name the
 *  conversation in the surrounding text. */
export function ChatAvatarGroup({ people, size: sizeProp = "md", online = false, className, overrides, ref, ...rest }: { people: ChatPerson[]; /** Short (sm, md…) or Figma (small, medium…) spelling. */ size?: "lg" | "md" | "sm" | "large" | "medium" | "small"; online?: boolean; className?: string; /** Figma instance overrides of its avatars (`{ "Avatar[0]": { theme: "accent" } }`), written by Zen Studio. */ overrides?: NestedOverrides; /** Ref to the root `<span>`. */ ref?: Ref<HTMLSpanElement> }) {
  const nest = useNested(overrides);
  const size = scaleKey(sizeProp, chatAvatarGroupSizes);
  return (
    <span {...dataAttributes(rest)} ref={ref} className={["zen-chat-group", className].filter(Boolean).join(" ")} data-size={size} aria-hidden="true">
      {people.slice(0, 2).map((p, index) => nest("Avatar", <Avatar key={p.name} size="xsmall" theme={chatAvatarOf(p).theme} background="subtle" src={p.src} alt="">{chatAvatarOf(p).initials}</Avatar>, index))}
      {online ? <span className="zen-chat-group__status" /> : null}
    </span>
  );
}

/**
 * Figma Chat/Conversation-List/List-Item (7522:371057 · content 6331:34480), composed from ListItem: 40px avatar,
 * Title (Body/Base/Bold when unread, Medium when read) · "•" · time (Body/Small/Regular, Neutral/Light), then the
 * Subtitle — unread text Body/Small/Bold Strongest + a 12px Positive "Active" status dot; read text Regular Light;
 * a missed call is Negative/Light (Medium) with its 16px icon while unread, Neutral/Light once read; an ongoing call is
 * Positive/Light.
 */
export function ChatConversationItem({ person, group, preview, call, callLabel, time, unread = false, online = false, selected, onClick, overrides, ref, ...rest }: ChatConversationItemProps) {
  const t = useZenLabels();
  const nest = useNested(overrides);
  const leading = group?.length
    ? nest("Avatar-Group", <ChatAvatarGroup people={group} online={online} />)
    : nest("Avatar", <Avatar size="medium" theme={chatAvatarOf(person).theme} background="subtle" src={person.src} alt="" status={online}>{chatAvatarOf(person).initials}</Avatar>);
  // The title's weight, the preview's style and tone, the call's icon and label, and the unread dot.
  const row = chatConversationModel({ call, unread, labels: t });
  return (
    <ListItem {...dataAttributes(rest)}
      ref={ref}
      className="zen-chat-convo"
      leading={leading}
      title={<span className="zen-chat-convo__title"><span className={`zen-chat-convo__name ${typographyStyles[row.titleStyle]}`}>{person.name}</span><span className={`zen-chat-convo__time ${typographyStyles["Body/Small/Regular"]}`} aria-hidden="true">•</span><span className={`zen-chat-convo__time ${typographyStyles["Body/Small/Regular"]}`}>{time}</span></span>}
      caption={
        <span className={`zen-chat-convo__preview ${typographyStyles[row.subtitleStyle]}`} data-tone={row.tone}>
          {row.call?.icon ? <Icon name={row.call.icon} size="sm" decorative /> : null}
          <span className="zen-chat-convo__preview-text">{row.call ? callLabel ?? row.call.label : preview}</span>
          {row.unreadDot ? <span className="zen-chat-convo__unread" role="img" aria-label={t.unread} /> : null}
        </span>
      }
      selected={selected}
      onClick={onClick}
    />
  );
}
