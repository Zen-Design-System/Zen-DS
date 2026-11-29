/**
 * Wave 3, group 9: Chat (tests/vue-behaviour/harness.ts). Everything a message opens — the desktop hover toolbar's
 * Reaction-Bar popover, the reactors panel (a popover on desktop, a Bottom Sheet on mobile) — renders nothing on the
 * server, so its open state is compared here, with the composer's typing, sending and reply bar.
 *
 * The desktop hover toolbar shows only while its message is hovered (or holds focus), so a step hovers the message before
 * clicking a toolbar button; the pointer then moves within the message and the toolbar stays. People have no photo (no
 * image loads while the steps run) and every icon is from the core set (no lazy icon bucket).
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const ava = { name: "Ava Chen" };
const bao = { name: "Nguyen Van Bao" };
const lan = { name: "Lan", theme: "accent" as const };
const question = "Are we still on for the review at 10?";
const original = { id: "m1", author: "Ava Chen", kind: "text" as const, text: question };
/** Who reacted with what: two kinds, so the reactors panel has emoji tabs. */
const reactions = [{ kind: "heart", by: [ava, bao] }, { kind: "like", by: [lan] }];

export const scenarios: Scenario[] = [
  {
    name: "ChatComposer: typing turns 👍 into Send, Enter sends (the parent records it), Shift+Enter adds a line",
    react: (record) => reactState<string[]>([], (sent, set) => (
      <div>
        <R.ChatThread>{sent.map((text, index) => <R.ChatMessage key={index} id={`m${index}`} side="you">{text}</R.ChatMessage>)}</R.ChatThread>
        <R.ChatComposer onSend={(text) => { record("send", text); set([...sent, text]); }} />
      </div>
    )),
    vue: (record) => vueState<string[]>([], (sent, set) => h("div", [
      h(V.ChatThread, null, () => sent.map((text, index) => h(V.ChatMessage, { key: index, id: `m${index}`, side: "you" }, () => text))),
      h(V.ChatComposer, { onSend: (text: string) => { record("send", text); set([...sent, text]); } }),
    ])),
    steps: [
      { click: "textarea" }, { press: "Hello" }, { press: "{Enter}" },
      { press: "Line one" }, { press: "{Shift>}{Enter}{/Shift}" }, { press: "Line two" }, { press: "{Enter}" },
    ],
  },
  {
    name: "ChatMessage (desktop): the hover toolbar's React opens the Reaction-Bar on its first emoji, a click picks one and focus returns to React",
    react: (record) => reactState<string | undefined>(undefined, (reaction, set) => (
      <R.ChatThread device="desktop">
        <R.ChatMessage id="m1" side="others" author={ava} reaction={reaction} reactions={reaction ? [{ kind: reaction }] : undefined}
          onReact={(kind) => { record("react", kind); set(kind); }}>{question}</R.ChatMessage>
      </R.ChatThread>
    )),
    vue: (record) => vueState<string | undefined>(undefined, (reaction, set) => h(V.ChatThread, { device: "desktop" }, () => [
      h(V.ChatMessage, {
        id: "m1", side: "others", author: ava, reaction, reactions: reaction ? [{ kind: reaction }] : undefined,
        onReact: (kind: string | undefined) => { record("react", kind); set(kind); },
      }, () => question),
    ])),
    // The third emoji is Surprised (Heart · LOL · Surprised · Sad · Angry · Like).
    steps: [{ hover: ".zen-chat-message__content" }, { click: ".zen-chat-message__hover button[aria-label='React']" }, { click: ".zen-chat-picker__emoji", nth: 2 }],
  },
  {
    name: "ChatComposerReply: Reply in the hover toolbar shows the bar and focuses the field; × and then Escape cancel it",
    react: (record) => reactState<R.ChatReplyTarget | undefined>(undefined, (replyTo, set) => (
      <div>
        <R.ChatThread device="desktop">
          <R.ChatMessage id="m1" side="others" author={ava} holdActions={R.chatHoldActions.others}
            onHoldAction={(id) => { record("holdAction", id); if (id === "reply") set(original); }}>{question}</R.ChatMessage>
        </R.ChatThread>
        <R.ChatComposer device="desktop" replyTo={replyTo} onCancelReply={() => { record("cancelReply"); set(undefined); }} onSend={(text) => record("send", text)} />
      </div>
    )),
    vue: (record) => vueState<V.ChatReplyTarget | undefined>(undefined, (replyTo, set) => h("div", [
      h(V.ChatThread, { device: "desktop" }, () => [
        h(V.ChatMessage, {
          id: "m1", side: "others", author: ava, holdActions: V.chatHoldActions.others,
          onHoldAction: (id: string) => { record("holdAction", id); if (id === "reply") set(original); },
        }, () => question),
      ]),
      h(V.ChatComposer, { device: "desktop", replyTo, onCancelReply: () => { record("cancelReply"); set(undefined); }, onSend: (text: string) => record("send", text) }),
    ])),
    // A text from others without onReact: the toolbar is Reply · More.
    steps: [
      { hover: ".zen-chat-message__content" }, { click: ".zen-chat-message__hover button[aria-label='Reply']" }, { click: ".zen-chat-composer-reply button" },
      { hover: ".zen-chat-message__content" }, { click: ".zen-chat-message__hover button[aria-label='Reply']" }, { press: "{Escape}" },
    ],
  },
  {
    name: "ChatReactions (desktop): the pill opens the reactors popover, an emoji tab filters it, Escape closes it with focus back on the pill",
    react: () => (
      <R.ChatThread device="desktop">
        <R.ChatMessage id="m1" side="others" author={ava} reactions={reactions}>{question}</R.ChatMessage>
      </R.ChatThread>
    ),
    vue: () => h(V.ChatThread, { device: "desktop" }, () => [h(V.ChatMessage, { id: "m1", side: "others", author: ava, reactions }, () => question)]),
    // The tabs: All 3 · ❤️ 2 · 👍 1.
    steps: [{ click: "button.zen-chat-reactions" }, { click: "[role=tab]", nth: 1 }, { press: "{Escape}" }],
  },
  {
    name: "ChatReactions (mobile): the pill opens the reactors Bottom Sheet, Escape closes it with focus back on the pill",
    react: () => (
      <R.ChatThread>
        <R.ChatMessage id="m1" side="others" author={ava} reactions={reactions}>{question}</R.ChatMessage>
      </R.ChatThread>
    ),
    vue: () => h(V.ChatThread, null, () => [h(V.ChatMessage, { id: "m1", side: "others", author: ava, reactions }, () => question)]),
    steps: [{ click: "button.zen-chat-reactions" }, { press: "{Escape}" }],
  },
];

describeBehaviour("chat", scenarios);
