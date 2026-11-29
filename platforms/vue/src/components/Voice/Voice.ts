import { defineComponent, h, onBeforeUnmount, onMounted, shallowRef, useId, type PropType, type SlotsType, type VNodeChild } from "vue";
import {
  aiVoiceLevelSize,
  aiVoiceModel,
  typographyStyles,
  VOICE_REDUCED_MOTION,
  voiceBarHeight,
  voiceRecorderModel,
  type AiVoiceState,
  type IconName,
  type VoiceRecorderState,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { slotContent } from "../../_shared/slots";
import { AiChatBubble } from "../AiChat/AiChat";
import { Badge } from "../Badge/Badge";
import { IconButton } from "../Button/Button";
import { Icon } from "../Icon/Icon";

export type { AiVoiceState, VoiceRecorderState } from "@zen-ds/core";

/*
 * Figma ❖ Voice (15081:1294), React: components/Voice. Both are 400 wide in Figma: Spacing/Padding/XLarge around,
 * Spacing/Gap/Medium between their rows, a transparent frame (put them on a Card or a Surface), and three Voice actions —
 * a Large Tertiary Button/Icon-Main either side of an XLarge Primary one, each over its Label/Small/Medium name.
 */

/**
 * Whether the viewer allows motion: still on the server and until mounted (React's server snapshot), then the viewer's
 * `prefers-reduced-motion`, followed as it changes. Only then do the sample waveform scroll and the voice signal move.
 */
function useMotionAllowed() {
  const moving = shallowRef(false);
  let query: MediaQueryList | undefined;
  const update = () => { moving.value = !query?.matches; };
  onMounted(() => {
    query = window.matchMedia?.(VOICE_REDUCED_MOTION);
    update();
    query?.addEventListener?.("change", update);
  });
  onBeforeUnmount(() => query?.removeEventListener?.("change", update));
  return moving;
}

// zen-allow-inline-style: each bar's height is its sound level (a data value, not a token).
const bar = (level: number, key: string) => h("span", { key, class: "zen-voice-wave__bar", style: { height: voiceBarHeight(level) } });

/**
 * A waveform: one bar per level (0–1), 3px wide, 2px apart, centred in its box. `loop` draws the levels twice on a track
 * that voice.css scrolls right to left by one copy per cycle, at Figma's 7 bars a second (React: Waveform).
 */
function waveform(levels: readonly number[], className: string, loop: boolean, fresh: boolean) {
  return h("span", { class: `zen-voice-wave ${className}`, "aria-hidden": "true", "data-live": loop || undefined, "data-fresh": (loop && fresh) || undefined }, loop
    // zen-allow-inline-style: the scroll distance and speed follow the number of bars in one copy (a data value).
    ? [h("span", { class: "zen-voice-wave__track", style: { "--zen-voice-frames": levels.length } }, [
      ...levels.map((level, index) => bar(level, `a${index}`)),
      ...levels.map((level, index) => bar(level, `b${index}`)),
    ])]
    : levels.map((level, index) => bar(level, String(index))));
}

/** One Voice action: an icon button over its visible name (the button's accessible name; the text is not read twice). */
function voiceAction({ icon, label, main = false, disabled = false, pressed, onClick }: { icon: IconName; label: string; main?: boolean; disabled?: boolean; pressed?: boolean; onClick?: () => void }) {
  return h("span", { class: "zen-voice-action", "data-main": main || undefined, "data-disabled": disabled || undefined }, [
    // The action's name is printed under it (Figma's Voice action), so a tooltip would repeat it. A toggle that is on
    // (Mute) shows it to everyone, not only to screen readers: the button's Figma Pressed look.
    h(IconButton, {
      appearance: "main",
      level: main ? "primary" : "tertiary",
      size: main ? "xl" : "lg",
      icon,
      "aria-label": label,
      "aria-pressed": pressed,
      state: pressed && !disabled ? "pressed" : undefined,
      tooltip: false,
      disabled,
      onClick,
    }),
    h("span", { class: `zen-voice-action__label ${typographyStyles["Label/Small/Medium"]}`, "aria-hidden": "true" }, label),
  ]);
}

/** Text as a prop, or the slot of the same name (React: a node prop). */
const textOrSlot = (slot: (() => VNodeChild) | undefined, text: string | undefined) => slotContent(slot) ?? text;

/**
 * Figma Voice Recorder (15084:79711), React: VoiceRecorder. A header (Body/Base/Medium name + a Small Subtle Badge:
 * Neutral Ready / Paused, Red Recording with its dot), the audio monitor (the elapsed time in Heading/Subheading, an 80px
 * waveform and its start / end times), the guidance, the transport (Discard · Record/Pause/Resume · Finish; Discard and
 * Finish disabled until there is a take), a divider and the input details.
 *
 * Your recorder drives `state`. The main action runs `onRecord`, `onPause` or `onResume` (`@record`, `@pause`,
 * `@resume`): without the one for the current state it is off, e.g. leave out `@resume` once a take reaches its length
 * limit. Discard and Finish emit `discard` and `finish`. `title`, `guidance`, `input` and `format` take text or a slot.
 * Only `class` and `data-*` attributes reach the root.
 */
export const VoiceRecorder = defineComponent({
  name: "VoiceRecorder",
  inheritAttrs: false,
  props: {
    /** Figma State: Ready (nothing recorded yet), Recording, Paused. Your recorder drives it. */
    state: { type: String as PropType<VoiceRecorderState>, default: "ready" },
    /** The header's name of the take (text, or the `title` slot). Default: the locale's "New recording". */
    title: { type: String },
    /** The take's length so far ("00:24.18"), Heading/Subheading. */
    elapsed: { type: String, default: "00:00.00" },
    /** The waveform window's start time under it ("00:16"). */
    start: { type: String, default: "00:00" },
    /** The waveform window's end time under it ("00:24"). */
    end: { type: String, default: "00:00" },
    /**
     * The recent sound levels, 0–1 each, oldest first (Figma draws 56). Unset: Figma's sample take, which scrolls while
     * recording and holds still when paused (still under reduced motion); Ready: a flat line. Yours are drawn as given:
     * push one level every 1/7 s and drop the oldest for the same 8-second window (`useVoiceLevels`).
     */
    levels: { type: Array as PropType<readonly number[]> },
    /** The line under the waveform (text, or the `guidance` slot). Default: what the state means. */
    guidance: { type: String },
    /** The footer's input device ("Built-in microphone"): text, or the `input` slot. */
    input: { type: String },
    /** The footer's format ("48 kHz · Mono"): text, or the `format` slot. */
    format: { type: String },
    /** Record (Ready): the main action; without it Record is off. */
    onRecord: { type: Function as PropType<() => void> },
    /** Pause (Recording): the main action; without it Pause is off. */
    onPause: { type: Function as PropType<() => void> },
    /** Resume (Paused): the main action; without it Resume is off (a take at its length limit). */
    onResume: { type: Function as PropType<() => void> },
  },
  emits: {
    /** Finish the take (Recording, Paused). */
    finish: () => true,
    /** Throw the take away (Recording, Paused). */
    discard: () => true,
  },
  slots: Object as SlotsType<{ title?: () => VNodeChild; guidance?: () => VNodeChild; input?: () => VNodeChild; format?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const titleId = useId();
    const moving = useMotionAllowed();
    // A take started here from Ready is new: its bars come in from the right edge. One shown already recording (Figma's
    // frame, a page that opens mid-take) is full from the start. Set while rendering, so the same render already sees it.
    let startedHere = props.state === "ready";
    return () => {
      const t = labels.value;
      const { ready, loop, wave, main, guidance, badge } = voiceRecorderModel({ state: props.state, levels: props.levels, moving: moving.value, labels: t });
      if (ready) startedHere = true;
      const onMain = main.action === "pause" ? props.onPause : main.action === "resume" ? props.onResume : props.onRecord;
      const input = textOrSlot(slots.input, props.input);
      const format = textOrSlot(slots.format, props.format);
      return h("div", { ...dataAttrs(attrs), class: ["zen-voice", "zen-voice-recorder", attrs.class], role: "group", "aria-labelledby": titleId, "data-state": props.state }, [
        h("div", { class: "zen-voice__header" }, [
          h("span", { id: titleId, class: `zen-voice__title ${typographyStyles["Body/Base/Medium"]}` }, [textOrSlot(slots.title, props.title) ?? t.voiceNewRecording]),
          props.state === "recording"
            ? h(Badge, { size: "sm", theme: "red", background: "subtle" }, () => badge)
            : h(Badge, { size: "sm", theme: "neutral", background: "subtle", leadingIcon: false }, () => badge),
        ]),
        h("div", { class: "zen-voice-recorder__monitor" }, [
          h("span", { class: `zen-voice-recorder__time ${typographyStyles["Heading/Subheading"]}`, role: "timer", "aria-live": "off" }, props.elapsed),
          waveform(wave, "zen-voice-recorder__wave", loop, startedHere),
          h("span", { class: `zen-voice-recorder__timeline ${typographyStyles["Caption/Regular"]}`, "aria-hidden": "true" }, [
            h("span", props.start),
            h("span", props.end),
          ]),
        ]),
        h("p", { class: `zen-voice__guidance ${typographyStyles["Body/Small/Regular"]}`, "aria-live": "polite" }, [textOrSlot(slots.guidance, props.guidance) ?? guidance]),
        h("div", { class: "zen-voice__actions" }, [
          voiceAction({ icon: "icon-x-circle-solid", label: t.voiceDiscard, disabled: ready, onClick: () => emit("discard") }),
          // Without its handler the main action is off (e.g. no Resume once a take reaches its limit).
          voiceAction({ main: true, icon: main.icon, label: main.label, disabled: !onMain, onClick: onMain }),
          voiceAction({ icon: "icon-stop-solid", label: t.voiceFinish, disabled: ready, onClick: () => emit("finish") }),
        ]),
        input || format ? h("div", { class: `zen-voice__details ${typographyStyles["Caption/Regular"]}` }, [h("span", [input]), h("span", [format])]) : null,
      ]);
    };
  },
});

/**
 * Figma AI Voice Conversation (15084:79715), React: AiVoiceConversation. The header (Body/Base/Medium name + a Small
 * Subtle Badge with its dot: Neutral Ready, Accent Listening / Responding), the 96px voice signal (the microphone when
 * ready, bars while listening or responding, resting dots while thinking or muted), the status, the transcript card
 * (the speaker over an AI/Chat-Bubble), the actions (Mute · Start talking / Done speaking / Interrupt · End) and the note.
 *
 * Mute is a toggle on `muted` (`v-model:muted`; emits `mutedChange` and `update:muted`). The main action emits `start`
 * (Ready), `done` (Listening) or `interrupt` (Thinking, Responding); End emits `end`. `name`, `heading`, `guidance`,
 * `speaker`, `transcript` and `note` take text or a slot. Only `class` and `data-*` attributes reach the root.
 */
export const AiVoiceConversation = defineComponent({
  name: "AiVoiceConversation",
  inheritAttrs: false,
  props: {
    /** Figma State: Ready (the microphone is off), Listening (you talk), Thinking, Responding (the assistant answers). */
    state: { type: String as PropType<AiVoiceState>, default: "ready" },
    /** The assistant's name in the header (text, or the `name` slot). Default: the locale's "Zen voice". */
    name: { type: String },
    /** The status heading (text, or the `heading` slot). Default: what the state means. */
    heading: { type: String },
    /** The status heading's level in the page outline (an `h3` by default; `2` straight under a screen's h1). */
    headingLevel: { type: Number as PropType<2 | 3 | 4 | 5 | 6>, default: 3 },
    /** The status line under the heading (text, or the `guidance` slot). Default: what the state means. */
    guidance: { type: String },
    /** Who the transcript is from (text, or the `speaker` slot); Ready: "Try saying". */
    speaker: { type: String },
    /** The transcript card's text (Figma AI/Chat-Bubble Side=AI): text, or the `transcript` slot. */
    transcript: { type: String },
    /**
     * The voice signal's bar levels while listening or responding, 0–1 each (Figma draws 5 and 7), from your audio.
     * Unset: Figma's bars move like speech (still under reduced motion). Muted while listening, the bars rest as dots.
     */
    levels: { type: Array as PropType<readonly number[]> },
    /** Mute (the left action, a toggle; off until the conversation starts). */
    muted: { type: Boolean, default: false },
    /** The note under the actions (text, or the `note` slot). Default: what the microphone is doing. */
    note: { type: String },
  },
  emits: {
    mutedChange: (_muted: boolean) => true,
    "update:muted": (_muted: boolean) => true,
    /** Start talking (Ready). */
    start: () => true,
    /** Done speaking (Listening): end the turn yourself when the voice falls silent. */
    done: () => true,
    /** Interrupt (Thinking, Responding). */
    interrupt: () => true,
    /** End the conversation (off while Ready). */
    end: () => true,
  },
  slots: Object as SlotsType<{
    name?: () => VNodeChild;
    heading?: () => VNodeChild;
    guidance?: () => VNodeChild;
    speaker?: () => VNodeChild;
    transcript?: () => VNodeChild;
    note?: () => VNodeChild;
  }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const nameId = useId();
    const toggleMute = () => {
      const next = !props.muted;
      emit("mutedChange", next);
      emit("update:muted", next);
    };
    return () => {
      const t = labels.value;
      const voice = aiVoiceModel({ state: props.state, levels: props.levels, muted: props.muted, labels: t });
      const { ready, thinking, bars, live, status, main } = voice;
      const transcript = slotContent(slots.transcript) ?? (props.transcript || undefined);
      return h("div", { ...dataAttrs(attrs), class: ["zen-voice", "zen-ai-voice", attrs.class], role: "group", "aria-labelledby": nameId, "data-state": props.state }, [
        h("div", { class: "zen-voice__header" }, [
          h("span", { id: nameId, class: `zen-voice__title ${typographyStyles["Body/Base/Medium"]}` }, [textOrSlot(slots.name, props.name) ?? t.voiceAssistant]),
          h(Badge, { size: "sm", theme: ready ? "neutral" : "accent", background: "subtle" }, () => status),
        ]),
        h("div", { class: "zen-ai-voice__presence" }, [
          h("span", { class: "zen-ai-voice__signal", "aria-hidden": "true", "data-live": live ? props.state : undefined, "data-thinking": thinking || undefined }, ready
            ? [h(Icon, { name: "icon-microphone-line", size: "lg", decorative: true })]
            // zen-allow-inline-style: each bar's height is the live voice level (a data value, not a token).
            : bars.map((px, index) => h("span", { key: index, class: "zen-ai-voice__level", style: { "--zen-ai-voice-level": aiVoiceLevelSize(px) } }))),
        ]),
        h("div", { class: "zen-ai-voice__status", "aria-live": "polite" }, [
          h(`h${props.headingLevel}`, { class: `zen-ai-voice__heading ${typographyStyles["Heading/Subheading"]}` }, [textOrSlot(slots.heading, props.heading) ?? voice.heading]),
          h("span", { class: `zen-ai-voice__guidance ${typographyStyles["Body/Small/Regular"]}` }, [textOrSlot(slots.guidance, props.guidance) ?? voice.guidance]),
        ]),
        transcript ? h("div", { class: "zen-ai-voice__context" }, [
          h("span", { class: `zen-ai-voice__speaker ${typographyStyles["Label/Small/Medium"]}` }, [textOrSlot(slots.speaker, props.speaker) ?? voice.speaker]),
          h(AiChatBubble, { side: "ai" }, () => transcript),
        ]) : null,
        h("div", { class: "zen-voice__actions" }, [
          voiceAction({ icon: "icon-microphone-off-solid", label: t.voiceMute, pressed: ready ? undefined : props.muted, disabled: ready, onClick: toggleMute }),
          voiceAction({ main: true, icon: main.icon, label: main.label, onClick: () => (main.action === "done" ? emit("done") : main.action === "interrupt" ? emit("interrupt") : emit("start")) }),
          voiceAction({ icon: "icon-x-circle-solid", label: t.voiceEnd, disabled: ready, onClick: () => emit("end") }),
        ]),
        h("p", { class: `zen-voice__note ${typographyStyles["Caption/Regular"]}` }, [textOrSlot(slots.note, props.note) ?? voice.note]),
      ]);
    };
  },
});
