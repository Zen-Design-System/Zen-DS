import { defineComponent, h, type PropType, type VNodeChild } from "vue";
import { chatFileBackground, chatFileIcon, chatFileTheme, chatReplyCaption, chatReplySummary, jumpToChatMessage, typographyStyles, type ChatReplyTarget, type ChatSide, type ZenLabels } from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { IconButton } from "../Button/Button";
import { DockIcon } from "../DockIcon/DockIcon";
import { Icon } from "../Icon/Icon";

export { chatReplySummary, jumpToChatMessage, type ChatReplyKind, type ChatReplyLabels, type ChatReplyTarget } from "@zen-ds/core";

/**
 * The body the quote and the composer bar share (React: ChatReplyBody): a photo thumb, the file Dock Icon (XSmall in
 * the quote, Small drawn at 2/3 in the composer bar), the kind's glyph, then the one- or two-line summary.
 */
function replyBody(target: ChatReplyTarget, labels: ZenLabels, lines: 1 | 2 = 1, dock: "xsmall" | "small" = "xsmall"): VNodeChild[] {
  const summary = chatReplySummary(target, labels);
  return [
    summary.thumb ? h("img", { class: "zen-chat-reply__thumb", src: summary.thumb.src, alt: "", loading: "lazy" }) : null,
    summary.file ? h(DockIcon, { size: dock, theme: chatFileTheme[summary.file], background: chatFileBackground(summary.file), icon: chatFileIcon[summary.file] }) : null,
    summary.icon ? h("span", { class: "zen-chat-reply__glyph", "aria-hidden": "true" }, [h(Icon, { name: summary.icon, size: "sm", decorative: true })]) : null,
    h("span", { class: `zen-chat-reply__text ${typographyStyles["Body/Small/Regular"]}`, "data-lines": lines, "data-deleted": target.kind === "deleted" ? "true" : undefined }, summary.text),
  ];
}

/**
 * In the thread, the quote above a reply bubble (Figma Chat/Reply/Quote 15467:1661; React: ChatReplyQuote). `side` is
 * the reply's side; `replier` names who replied, for the caption ("Ava replied to you"). Pressing the quote jumps to the
 * original: `on-jump` (a prop, as React's default needs to know it is there), else a scroll and flash in the same thread.
 * The quote of a deleted message is plain text. Only `data-*` attributes reach the root, as in React.
 */
export const ChatReplyQuote = defineComponent({
  name: "ChatReplyQuote",
  inheritAttrs: false,
  props: {
    target: { type: Object as PropType<ChatReplyTarget>, required: true },
    side: { type: String as PropType<ChatSide>, required: true },
    replier: { type: String },
    /** Pressing the quote; without it, the thread scrolls to the original and flashes it (`jumpToChatMessage`). */
    onJump: { type: Function as PropType<(id: string) => void> },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    return () => {
      const t = labels.value;
      const { target } = props;
      const caption = chatReplyCaption(target, props.side, props.replier, t);
      const summary = chatReplySummary(target, t);
      return h("div", { ...dataAttrs(attrs), class: "zen-chat-reply", "data-side": props.side }, [
        h("span", { class: `zen-chat-reply__caption ${typographyStyles["Caption/Regular"]}` }, [h(Icon, { name: "icon-reply-solid", size: "xs", decorative: true }), caption]),
        target.kind === "deleted"
          ? h("span", { class: "zen-chat-reply__quote", "data-kind": target.kind, "data-static": "true" }, replyBody(target, t, 2))
          : h("button", {
            type: "button",
            class: "zen-chat-reply__quote",
            "data-kind": target.kind,
            "aria-label": `${caption}: ${summary.text}. ${t.goToOriginal}`,
            onClick: (event: MouseEvent) => {
              if (props.onJump) props.onJump(target.id);
              else jumpToChatMessage(event.currentTarget as HTMLElement, target.id);
            },
          }, replyBody(target, t, 2)),
      ]);
    };
  },
});

/**
 * In the composer, the "Replying to …" bar above the field (Figma Chat/Composer-Reply 15469:1669; React:
 * ChatComposerReply), with × to cancel when `on-cancel` is given (a prop: the × shows only with it).
 */
export const ChatComposerReply = defineComponent({
  name: "ChatComposerReply",
  inheritAttrs: false,
  props: {
    target: { type: Object as PropType<ChatReplyTarget>, required: true },
    onCancel: { type: Function as PropType<() => void> },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    return () => {
      const t = labels.value;
      const label = t.replyingTo(props.target.fromYou ? t.yourself : props.target.author);
      return h("div", { ...dataAttrs(attrs), class: "zen-chat-composer-reply", role: "status", "aria-live": "polite" }, [
        h("span", { class: "zen-chat-composer-reply__body" }, [
          h("span", { class: `zen-chat-composer-reply__title ${typographyStyles["Body/Small/Medium"]}` }, label),
          h("span", { class: "zen-chat-composer-reply__preview" }, replyBody(props.target, t, 1, "small")),
        ]),
        props.onCancel
          ? h(IconButton, { appearance: "flat", level: "primary", size: "sm", "aria-label": t.cancelReply, onClick: () => props.onCancel?.() }, { icon: () => h(Icon, { name: "icon-x-small-line" }) })
          : null,
      ]);
    };
  },
});
