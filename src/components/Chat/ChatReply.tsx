import type { Ref } from "react";
import { IconButton } from "../Button";
import { DockIcon } from "../DockIcon";
import { Icon } from "../Icon";
import { useZenLabels } from "../_shared/zen-context";
import { typographyStyles } from "../../tokens/typography.generated";
import { chatFileBackground, chatFileIcon, chatFileTheme, chatReplyCaption, chatReplySummary, jumpToChatMessage, type ChatReplyTarget, type ChatSide } from "./model";
import "./chat-reply.css";
import "../Icon/core";
import { dataAttributes } from "../_shared/data-attributes";

/**
 * Reply to a message (composed from Zen tokens and the Chat primitives, following the common pattern of Messenger /
 * iMessage / WhatsApp / Slack; built back into Figma from this code on 2026-10-13, page ❖ Chat › Chat Reply:
 * Chat/Reply/Quote 15467:1661 (Side × Kind), Chat/Conversation/Reply 15468:1658, Chat/Composer-Reply 15469:1669):
 * - the composer shows a "Replying to …" bar above the field (Escape or × cancels);
 * - the sent reply carries a quote above its bubble — "Ava replied to you" + a muted preview of the original —
 *   and pressing the quote jumps to the original message and flashes it. The quote of a deleted message is plain
 *   text, not a button: there is nothing left to jump to.
 * The preview adapts to what is being replied to: text (2 lines), photo(s), file, call, voice or a deleted message.
 */
export { chatReplySummary, jumpToChatMessage, type ChatReplyKind, type ChatReplyLabels, type ChatReplyTarget } from "./model";

/**
 * Shared body of the quote and the composer bar: leading icon / file Dock Icon · summary · trailing photo thumb.
 * `dock` is the file Dock Icon's size: XSmall in the quote, Small (drawn at 2/3 by chat-reply.css) in the composer bar,
 * as Figma Chat/Reply/Quote and Chat/Composer-Reply.
 */
function ChatReplyBody({ target, lines = 1, dock = "xsmall" }: { target: ChatReplyTarget; lines?: 1 | 2; dock?: "xsmall" | "small" }) {
  const t = useZenLabels();
  const summary = chatReplySummary(target, t);
  return (
    <>
      {summary.thumb ? <img className="zen-chat-reply__thumb" src={summary.thumb.src} alt="" loading="lazy" /> : null}
      {summary.file ? <DockIcon size={dock} theme={chatFileTheme[summary.file]} background={chatFileBackground(summary.file)} icon={chatFileIcon[summary.file]} /> : null}
      {summary.icon ? <span className="zen-chat-reply__glyph" aria-hidden="true"><Icon name={summary.icon} size="sm" decorative /></span> : null}
      <span className={`zen-chat-reply__text ${typographyStyles["Body/Small/Regular"]}`} data-lines={lines} data-deleted={target.kind === "deleted" ? "true" : undefined}>{summary.text}</span>
    </>
  );
}

/**
 * In the thread: the quote above a reply bubble. `side` is the reply's side (it aligns with the reply);
 * `replier` names who replied ("You" for your own replies) for the caption. Pressing the quote jumps to the original
 * (`onJump`, or scroll + flash in the same thread); the quote of a deleted message ("Message unavailable") is plain
 * text with no hover, since there is nothing to jump to.
 */
export function ChatReplyQuote({ target, side, replier, onJump, ref, ...rest }: { target: ChatReplyTarget; side: ChatSide; replier?: string; onJump?: (id: string) => void; /** Ref to the root `<div>`. */ ref?: Ref<HTMLDivElement> }) {
  const t = useZenLabels();
  // Who replied to whom ("Ava replied to you", "You replied to yourself").
  const caption = chatReplyCaption(target, side, replier, t);
  const summary = chatReplySummary(target, t);
  return (
    <div {...dataAttributes(rest)} ref={ref} className="zen-chat-reply" data-side={side}>
      <span className={`zen-chat-reply__caption ${typographyStyles["Caption/Regular"]}`}><Icon name="icon-reply-solid" size="xs" decorative />{caption}</span>
      {target.kind === "deleted" ? (
        <span className="zen-chat-reply__quote" data-kind={target.kind} data-static="true"><ChatReplyBody target={target} lines={2} /></span>
      ) : (
        <button type="button" className="zen-chat-reply__quote" data-kind={target.kind} aria-label={`${caption}: ${summary.text}. ${t.goToOriginal}`}
          onClick={(event) => { if (onJump) onJump(target.id); else jumpToChatMessage(event.currentTarget, target.id); }}>
          <ChatReplyBody target={target} lines={2} />
        </button>
      )}
    </div>
  );
}

/** In the composer: the "Replying to …" bar above the field, with × to cancel. */
export function ChatComposerReply({ target, onCancel, ref, ...rest }: { target: ChatReplyTarget; onCancel?: () => void; /** Ref to the root `<div>`. */ ref?: Ref<HTMLDivElement> }) {
  const t = useZenLabels();
  const label = t.replyingTo(target.fromYou ? t.yourself : target.author);
  return (
    <div {...dataAttributes(rest)} ref={ref} className="zen-chat-composer-reply" role="status" aria-live="polite">
      <span className="zen-chat-composer-reply__body">
        <span className={`zen-chat-composer-reply__title ${typographyStyles["Body/Small/Medium"]}`}>{label}</span>
        <span className="zen-chat-composer-reply__preview"><ChatReplyBody target={target} dock="small" /></span>
      </span>
      {onCancel ? <IconButton appearance="flat" level="primary" size="sm" aria-label={t.cancelReply} onClick={onCancel} icon={<Icon name="icon-x-small-line" />} /> : null}
    </div>
  );
}

