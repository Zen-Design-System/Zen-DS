import { defineComponent, h, isVNode, nextTick, ref, shallowRef, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import { aiChatBubbleModel, aiChatFieldKeyAction, aiChatFieldModel, isAiChatFieldControl, typographyStyles, type AiChatFieldStyle, type IconName } from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { useLiquidGlass } from "../../_shared/liquid-glass";
import { slotContent } from "../../_shared/slots";
import { IconButton } from "../Button/Button";
import { Chip } from "../Chip/Chip";
import { Icon } from "../Icon/Icon";
import { Tooltip } from "../Tooltip/Tooltip";

export type { AiChatFieldStyle } from "@zen-ds/core";

/** One action under a bubble: an icon-only button, named and shown by a Tooltip. */
export interface AiChatAction {
  /** An icon name ("icon-copy-line") or your own icon vnode. */
  icon: IconName | VNode;
  label: string;
  onClick?: () => void;
  pressed?: boolean;
}

type Handler = () => void;

/** An icon-only action of the field (React passes `icon={<Icon name=… />}`). */
const action = (appearance: "main" | "flat", icon: IconName, props: Record<string, unknown>) =>
  h(IconButton, { appearance, level: "primary", size: "md", ...props }, { icon: () => h(Icon, { name: icon }) });

/**
 * Figma AI/Chat-Field (12074:16888), React: components/AiChat. One row (+ · prompt · model · microphone · Primary) that
 * becomes two rows for long prompts. The Primary is Voice when empty, Send once there is text, Stop while `busy`. Enter
 * sends (`@submit` with the trimmed text), Shift+Enter adds a line; Tab also calls `on-accept` and Escape clears with
 * `on-clear`. The +, the microphone and Voice appear only with their handler (`@attach`, `@voice` / `@voice-mode`), so
 * the field never shows a button that does nothing. Only `data-*` attributes reach the `<form>`, as in React.
 *
 *   <AiChatField v-model:value="prompt" model="AI Model V 1.0" :busy="streaming" @stop="stop" @submit="ask" />
 */
export const AiChatField = defineComponent({
  name: "AiChatField",
  inheritAttrs: false,
  props: {
    /** Prompt placeholder, also the field's accessible name (the locale's "Ask me anything" by default). */
    placeholder: { type: String },
    fieldStyle: { type: String as PropType<AiChatFieldStyle>, default: "default" },
    /** Figma Model: the model switch label; the `model` slot takes any content. Open your model menu from `@model-click`. */
    model: { type: [String, Number] },
    /** Figma Leading-Actions (+): attachments or tools. A prop rather than an emit: the + appears only with it. */
    onAttach: { type: Function as PropType<Handler> },
    /** The microphone (dictation); also the empty field's Voice action unless `on-voice-mode` is set. */
    onVoice: { type: Function as PropType<Handler> },
    /** The empty field's Voice action (start voice mode). Default: `on-voice`. */
    onVoiceMode: { type: Function as PropType<Handler> },
    /** Figma State=Voice: the prompt reads "Listening…" and the microphone becomes Stop (`@stop-listening`). */
    listening: { type: Boolean, default: false },
    /** While the reply streams, the primary button becomes Stop (`@stop`). */
    busy: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    /** The prompt text, controlled (`v-model:value`); leave it out to let the field keep its own. */
    value: { type: String, default: undefined },
    /** Initial prompt text when uncontrolled. */
    defaultValue: { type: String, default: "" },
    /** Tab accepts what the app proposes for the prompt, then moves focus as in any field. Pass it only while there is something to accept. */
    onAccept: { type: Function as PropType<Handler> },
    /** Escape clears the prompt and calls it. Pass it only while there is something to clear; without it Escape does nothing. */
    onClear: { type: Function as PropType<Handler> },
  },
  emits: {
    submit: (_text: string) => true,
    modelClick: () => true,
    stopListening: () => true,
    stop: () => true,
    valueChange: (_text: string) => true,
    "update:value": (_text: string) => true,
  },
  slots: Object as SlotsType<{ model?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const glass = useLiquidGlass("liquid-glass-normal", () => props.fieldStyle === "liquid-glass");
    const own = ref(props.defaultValue);
    const text = () => props.value ?? own.value;
    const setText = (next: string) => {
      if (props.value === undefined) own.value = next;
      emit("valueChange", next);
      emit("update:value", next);
    };
    const input = shallowRef<HTMLTextAreaElement | null>(null);
    const submit = (event?: Event) => {
      event?.preventDefault();
      const current = text();
      if (!current.trim().length || props.busy) return;
      emit("submit", current.trim());
      setText("");
    };
    const onInput = (event: Event) => {
      const element = event.target as HTMLTextAreaElement;
      setText(element.value);
      // Controlled: the prompt shows `value` until the parent passes the new one (React's controlled textarea).
      if (props.value !== undefined) void nextTick(() => { if (element.value !== text()) element.value = text(); });
    };
    const onKeydown = (event: KeyboardEvent) => {
      const key = aiChatFieldKeyAction(event, { canAccept: Boolean(props.onAccept), canClear: Boolean(props.onClear) });
      if (key === "submit") { event.preventDefault(); submit(); }
      // Tab keeps the guess and still moves focus (into the proposed UI when it is next): never a keyboard trap.
      else if (key === "accept") props.onAccept?.();
      else if (key === "clear") { event.preventDefault(); setText(""); props.onClear?.(); }
    };
    // The whole field is the prompt's hit area: a click on the padding, the placeholder or the gaps between the controls
    // types into the prompt (caret at the end); the buttons keep their own action.
    const keepCaret = (event: MouseEvent) => { if (!props.disabled && !isAiChatFieldControl(event.target)) event.preventDefault(); };
    const focusPrompt = (event: MouseEvent) => {
      const element = input.value;
      if (props.disabled || !element || isAiChatFieldControl(event.target) || document.activeElement === element) return;
      element.focus();
      element.setSelectionRange(element.value.length, element.value.length);
    };

    return () => {
      const t = labels.value;
      const current = text();
      const voiceMode = props.onVoiceMode ?? props.onVoice;
      const field = aiChatFieldModel({ text: current, placeholder: props.placeholder, listening: props.listening, busy: props.busy, voiceMode: Boolean(voiceMode), labels: t });
      const model = slotContent(slots.model) ?? props.model;
      const disabled = props.disabled;
      const primary = field.primary === "stop"
        ? action("main", "icon-stop-solid", { "aria-label": t.stopGenerating, onClick: () => emit("stop") })
        : field.primary === "send"
          ? action("main", "icon-arrow-up-line", { type: "submit", "aria-label": t.send, disabled: disabled || !field.typing })
          : action("main", "icon-recording-02-line", { "aria-label": t.startVoiceMode, disabled, onClick: () => voiceMode?.() });
      const dictate = props.listening
        ? action("flat", "icon-stop-solid", { "aria-label": t.stopDictation, disabled, onClick: () => emit("stopListening") })
        : props.onVoice ? action("flat", "icon-microphone-line", { "aria-label": t.dictate, disabled, onClick: () => props.onVoice?.() }) : null;
      return h("form", {
        ...dataAttrs(attrs),
        ref: glass,
        class: ["zen-ai-field", attrs.class],
        "data-style": props.fieldStyle,
        "data-long": field.long ? "true" : undefined,
        "data-leading": props.onAttach ? undefined : "none",
        onSubmit: submit,
        onMousedown: keepCaret,
        onClick: focusPrompt,
      }, [
        h("textarea", { ref: input, class: `zen-ai-field__input ${typographyStyles["Body/Extra/Medium"]}`, rows: 1, value: current, "aria-label": field.prompt, disabled, onInput, onKeydown }),
        // Figma Text (trunc): one line with an ellipsis — a textarea placeholder can only clip, so it is drawn here.
        current ? null : h("span", { class: `zen-ai-field__placeholder ${typographyStyles["Body/Extra/Medium"]}`, "aria-hidden": "true" }, field.placeholder),
        props.onAttach
          ? h("div", { class: "zen-ai-field__leading" }, [action("flat", "icon-plus-line", { "aria-label": t.addFilesAndTools, disabled, onClick: () => props.onAttach?.() })])
          : null,
        h("div", { class: "zen-ai-field__trailing" }, [
          model
            ? h("button", { type: "button", class: `zen-ai-field__model ${typographyStyles["Body/Base/Medium"]}`, onClick: () => emit("modelClick"), "aria-haspopup": "menu", disabled }, [
              model,
              h(Icon, { name: "icon-chevron-down-line", decorative: true }),
            ])
            : null,
          dictate,
          primary,
        ]),
      ]);
    };
  },
});

/**
 * Figma AI/Chat-Bubble (4218:1270), React: AiChatBubble. You = a Neutral/Subtle bubble, right-aligned; AI = plain text
 * across the column. `thinking` (or `streaming` before any text) shows three dots in a looping wave; `streaming` a pulsing
 * caret after the text. `actions` (each an icon-only button named and shown by a Tooltip) and `version` ("1/2", or the
 * `version` slot) sit under the bubble.
 */
export const AiChatBubble = defineComponent({
  name: "AiChatBubble",
  inheritAttrs: false,
  props: {
    side: { type: String as PropType<"you" | "ai">, required: true },
    /** Figma Items slot: actions shown on hover / focus (You: copy · edit; AI: like · dislike · regenerate · copy). */
    actions: { type: Array as PropType<AiChatAction[]>, default: () => [] },
    /** AI: which answer version is shown ("1/2"); the `version` slot takes any content. */
    version: { type: [String, Number] },
    /** AI: the reply is still streaming (a pulsing caret follows the text). */
    streaming: { type: Boolean, default: false },
    /** AI: the assistant is working and no text has arrived yet — three dots in a looping wave. */
    thinking: { type: Boolean, default: false },
    /** Accessible name of the thinking indicator (the locale's "Thinking" by default). */
    thinkingLabel: { type: String },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; version?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const labels = useZenLabels();
    return () => {
      const content = slotContent(slots.default);
      const bubble = aiChatBubbleModel({ side: props.side, streaming: props.streaming, thinking: props.thinking, empty: content === undefined });
      const version = slotContent(slots.version) ?? props.version;
      return h("div", { ...dataAttrs(attrs), class: ["zen-ai-bubble", attrs.class], ...bubble.attributes }, [
        bubble.dots
          ? h("span", { class: "zen-ai-thinking", role: "status", "aria-label": props.thinkingLabel ?? labels.value.thinking }, [h("i"), h("i"), h("i")])
          : h("div", { class: `zen-ai-bubble__content ${typographyStyles["Body/Extra/Regular"]}` }, [content]),
        props.actions.length || version ? h("div", { class: "zen-ai-bubble__actions" }, [
          // The Tooltip's hover and focus live on its anchor, so the nested layer inside it keeps the tooltip.
          ...props.actions.map((action) => h(Tooltip, { key: action.label, content: action.label, placement: "bottom" }, {
            default: () => [h(IconButton, {
              appearance: "flat", level: "primary", size: "sm", "aria-label": action.label, "aria-pressed": action.pressed, onClick: action.onClick,
              ...(isVNode(action.icon) ? {} : { icon: action.icon }),
            }, isVNode(action.icon) ? { icon: () => [action.icon] } : {})],
          })),
          version ? h("span", { class: `zen-ai-bubble__version ${typographyStyles["Body/Small/Regular"]}` }, [version]) : null,
        ]) : null,
      ]);
    };
  },
});

/** One suggestion under the field (React: AiChatSuggestion): a Chip/Normal. */
export interface AiChatSuggestion {
  label: string;
  /** Leading icon: an icon name ("icon-lightbulb-line") or your own icon vnode. */
  icon?: IconName | VNode;
  onClick?: () => void;
}

/**
 * Figma AI/Chat-Block/Pale (7140:115622), React: AiChatBlock. The empty state of a conversation: the logo and greeting
 * (Heading/1), then its content (an AiChatField) and the `suggestions` (Chip/Normal Medium Secondary, Leading-Icon).
 */
export const AiChatBlock = defineComponent({
  name: "AiChatBlock",
  inheritAttrs: false,
  props: {
    /** Say-Hi heading (the locale's "How can I help you today?" by default); the `greeting` slot takes any content. */
    greeting: { type: [String, Number] },
    /** Heading level of the greeting: 2, or 1 when the block opens the page; only the tag changes. */
    headingLevel: { type: Number as PropType<1 | 2 | 3>, default: 2 },
    /** Say-Hi logo by icon name (the Zen mark by default); the `logo` slot takes any content. */
    logo: { type: String as PropType<IconName | string> },
    /** Chips under the content; each calls its own `onClick`. */
    suggestions: { type: Array as PropType<AiChatSuggestion[]>, default: () => [] },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; greeting?: () => VNodeChild; logo?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const labels = useZenLabels();
    return () => {
      const greeting = slotContent(slots.greeting) ?? (props.greeting === undefined ? labels.value.greeting : props.greeting);
      return h("section", { ...dataAttrs(attrs), class: ["zen-ai-block", attrs.class], "aria-label": labels.value.assistant }, [
        h("div", { class: "zen-ai-block__hello" }, [
          h("span", { class: "zen-ai-block__logo", "aria-hidden": "true" }, [iconPart(slots.logo, props.logo ?? "icon-zen")]),
          h(`h${props.headingLevel}`, { class: `zen-ai-block__greeting ${typographyStyles["Heading/1"]}` }, [greeting]),
        ]),
        h("div", { class: "zen-ai-block__contents" }, [
          slots.default?.(),
          props.suggestions.length
            ? h("div", { class: "zen-ai-block__suggestions" }, props.suggestions.map((suggestion) => {
              const { icon } = suggestion;
              // React hands the Chip a drawn icon (renderIcon, the Icon's own size), not the name.
              return h(Chip, {
                key: suggestion.label, variant: "normal", size: "medium", level: "secondary", theme: icon ? "leading-icon" : "text-only", onClick: suggestion.onClick,
              }, icon ? { default: () => suggestion.label, leading: () => (typeof icon === "string" ? iconPart(undefined, icon) : icon) } : { default: () => suggestion.label });
            }))
            : null,
        ]),
      ]);
    };
  },
});

/** Conversation column (max 800, gap 24), React: AiChatThread; the field docks at the bottom. A live log for readers. */
export const AiChatThread = defineComponent({
  name: "AiChatThread",
  inheritAttrs: false,
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(_props, { attrs, slots }) {
    const labels = useZenLabels();
    return () => h("div", {
      ...dataAttrs(attrs),
      class: ["zen-ai-thread", attrs.class],
      role: "log",
      // Accessible name of the conversation (the locale's "Conversation" by default).
      "aria-label": (attrs["aria-label"] as string | undefined) ?? labels.value.conversation,
      "aria-live": "polite",
    }, [slots.default?.()]);
  },
});
