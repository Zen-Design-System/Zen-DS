import type { ParitySpec } from "../../../parity";

const noop = () => {};
const long = "Summarise the Q3 report in three bullets, with the numbers first and a note on churn.";
const field = { $: "AiChatField", onSubmit: noop, onStop: noop, model: "AI Model V 1.0" };

export default {
  AiChatField: {
    // The playground: Default style, the model switch, Stop while the reply streams.
    base: { onSubmit: noop, onStop: noop, model: "AI Model V 1.0" },
    cases: [
      { model: undefined, $label: "no model switch" },
      { model: { $: "strong", children: "Zen 2" }, $label: "model as a node" },
      { onAttach: noop, $label: "the + with onAttach" },
      { onVoice: noop, $label: "microphone and Voice with onVoice" },
      { onVoiceMode: noop, $label: "Voice without the microphone" },
      { onVoice: noop, onVoiceMode: noop, onAttach: noop, fieldStyle: "surface" },
      { onVoice: noop, listening: true, onStopListening: noop, $label: "dictation: Listening… and Stop" },
      { listening: true, $label: "listening without onVoice still shows Stop dictation" },
      { placeholder: "Ask Zen", listening: true, $label: "the field keeps its own name while listening" },
      { placeholder: "Ask Zen about your workspace" },
      { defaultValue: "Summarise the Q3 report", $label: "typing: Send" },
      { defaultValue: "Summarise", onVoice: noop, $label: "typing hides Voice, keeps the microphone" },
      { defaultValue: long, $label: "a long prompt takes two rows" },
      { defaultValue: "First line\nSecond line", $label: "a new line takes two rows" },
      { defaultValue: "   ", $label: "blank text: no placeholder, Send stays disabled" },
      { value: "Controlled prompt", defaultValue: "ignored" },
      { value: "", defaultValue: "ignored", $label: "controlled empty wins over the default" },
      { busy: true, defaultValue: "Summarise", $label: "busy: Stop wins over Send" },
      { disabled: true, onAttach: noop, onVoice: noop, defaultValue: "Draft" },
      { disabled: true, onVoiceMode: noop },
      { onAccept: noop, onClear: noop },
      { fieldStyle: "liquid-glass", onAttach: noop },
      // Only data-* reach the form, as in React.
      { class: "chat-field", "data-testid": "field", id: "dropped", "aria-label": "dropped" },
    ],
  },
  AiChatBubble: {
    base: { side: "ai", children: "Revenue grew 12% quarter on quarter." },
    cases: [
      { side: "you", children: "Summarise the Q3 report in three bullets." },
      { side: "you", actions: [{ icon: "icon-copy-solid", label: "Copy" }, { icon: "icon-edit-02-line", label: "Edit" }], $label: "You: copy and edit in tooltips" },
      { version: "1/1", actions: [{ icon: "icon-thumbs-up-line", label: "Good response", pressed: true, onClick: noop }, { icon: "icon-x-circle-line", label: "Bad response", pressed: false }, { icon: "icon-refresh-ccw-01-line", label: "Regenerate" }], $label: "AI: pressed actions beside the version" },
      { actions: [{ icon: "icon-copy-solid", label: "Copy" }], thinking: true, $label: "one action under the thinking dots" },
      { actions: [], $label: "no actions, no version: no row" },
      { streaming: true, $label: "streaming text: the caret" },
      { streaming: true, children: undefined, $label: "streaming with no text yet: the dots" },
      { streaming: true, children: "", $label: "streaming empty text: the dots" },
      { thinking: true, children: undefined },
      { thinking: true, thinkingLabel: "Working on it" },
      { side: "you", thinking: true, $label: "thinking is AI only" },
      { side: "you", streaming: true, children: undefined, $label: "a streaming You bubble has no dots" },
      { version: "1/2" },
      { version: { $: "strong", children: "2/2" } },
      { children: [{ $: "p", children: "First paragraph." }, { $: "p", children: "Second paragraph." }] },
      { class: "turn", "data-testid": "bubble", id: "dropped" },
    ],
  },
  AiChatBlock: {
    // The playground's empty state: the greeting, the Zen mark and the field.
    base: { children: field },
    cases: [
      // The stories' suggestions: Chip/Normal Medium Secondary, Leading-Icon with an icon.
      { suggestions: [{ label: "Help me write", icon: "icon-edit-02-line" }, { label: "Summarize text", icon: "icon-align-left-line" }], $label: "suggestions with icons" },
      { suggestions: [{ label: "Plan a trip", onClick: noop }, { label: "Write a poem" }], $label: "text-only suggestions" },
      { suggestions: [], $label: "no suggestions" },
      { headingLevel: 1 },
      { headingLevel: 3 },
      { greeting: "Welcome back, Lan" },
      { greeting: { $: "span", children: "Good morning" } },
      { greeting: "", $label: "an empty greeting stays empty" },
      { logo: "icon-star-01-solid" },
      { logo: { $: "Icon", name: "icon-star-01-solid", title: "Zen" } },
      { logo: "Z", $label: "a logo that is not an icon name" },
      { children: { $: "p", children: "Content" } },
      { class: "home", "data-testid": "block", id: "dropped" },
    ],
  },
  AiChatThread: {
    // Plain turns, so the thread's own markup is checked apart from AiChatBubble's.
    base: {
      children: [
        { $: "div", class: "turn", children: "Summarise the Q3 report in three bullets." },
        { $: "div", class: "turn", children: "Revenue grew 12% quarter on quarter." },
        field,
      ],
    },
    cases: [
      { "aria-label": "Support chat" },
      { children: { $: "p", children: "No messages yet" } },
      { class: "thread", "data-testid": "thread", id: "dropped" },
    ],
  },
} satisfies ParitySpec;
