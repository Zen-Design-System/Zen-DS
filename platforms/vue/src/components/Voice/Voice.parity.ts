import type { ParitySpec } from "../../../parity";

// The playground's Voice (PlatformVoicePlayground): a take recording at 00:24.18 with its input details and every
// handler, and a conversation listening to "Help me plan a calm start to my day…". The server draws the still waveform
// (React's motion snapshot is "still" on the server), so the moving sample is proved in the browser, not here.
const noop = () => undefined;
const levels = [0.1, 0.4, 0.8, 1.2, -0.2, 0.55, 0.3];

export default {
  VoiceRecorder: {
    base: {
      state: "recording",
      elapsed: "00:24.18",
      start: "00:16",
      end: "00:24",
      input: "Built-in microphone",
      format: "48 kHz · Mono",
      onRecord: noop,
      onPause: noop,
      onResume: noop,
      onFinish: noop,
      onDiscard: noop,
    },
    cases: [
      { state: "ready", elapsed: "00:00.00", start: "00:00", end: "00:00", $label: "ready, as the playground draws it" },
      { state: "ready", onRecord: undefined, $label: "ready without onRecord: Record is off" },
      { state: "recording", onPause: undefined, $label: "recording without onPause: Pause is off" },
      { state: "paused", onResume: undefined, $label: "paused without onResume (a take at its limit): Resume is off" },
      { onRecord: undefined, onPause: undefined, onResume: undefined, onFinish: undefined, onDiscard: undefined, $label: "no handlers" },
      { elapsed: undefined, start: undefined, end: undefined, input: undefined, format: undefined, $label: "defaults: times, no details" },
      { input: "Built-in microphone", format: undefined, $label: "input only" },
      { input: undefined, format: "48 kHz · Mono", $label: "format only" },
      { input: { $: "strong", children: "USB microphone" }, format: { $: "em", children: "44.1 kHz" }, $label: "node details" },
      { title: "Standup notes", $label: "a title" },
      { title: { $: "strong", children: "Standup notes" }, guidance: { $: "em", children: "Speak close to the microphone." }, $label: "node title and guidance" },
      { guidance: "Recording for the task", $label: "own guidance" },
      { levels, $label: "your levels while recording (clamped)" },
      { levels, state: "paused", $label: "your levels while paused" },
      { levels, state: "ready", $label: "your levels while ready: a flat line" },
      { levels: [], $label: "no levels yet" },
      { class: "card-voice", id: "dropped", style: { color: "red" }, "data-testid": "recorder", "aria-label": "dropped", $label: "class and data-* reach the root" },
    ],
  },
  AiVoiceConversation: {
    base: {
      state: "listening",
      transcript: "Help me plan a calm start to my day…",
      muted: false,
      onMutedChange: noop,
      onStart: noop,
      onDone: noop,
      onInterrupt: noop,
      onEnd: noop,
    },
    cases: [
      { state: "ready", transcript: "“Help me plan a calm start to my day.”", $label: "ready with a suggestion" },
      { state: "responding", transcript: "Start with five quiet minutes, then choose one thing that matters today.", $label: "responding, as the playground draws it" },
      { state: "thinking", transcript: "Move the review to eleven.", $label: "thinking" },
      { muted: true, $label: "muted while listening: the signal rests" },
      { muted: true, state: "responding", $label: "muted while responding" },
      { muted: true, state: "thinking", $label: "muted while thinking" },
      { muted: true, state: "ready", $label: "muted while ready: no pressed state" },
      { headingLevel: 2 },
      { headingLevel: 4 },
      { headingLevel: 5 },
      { headingLevel: 6 },
      { transcript: undefined, $label: "no transcript: no card" },
      { transcript: "", $label: "an empty transcript: no card" },
      { transcript: { $: "em", children: "Help me plan" }, speaker: { $: "strong", children: "You" }, $label: "node transcript and speaker" },
      { name: "Zen", heading: "Go ahead", guidance: "I am listening.", speaker: "You", note: "Your microphone is on.", $label: "own words" },
      { name: { $: "strong", children: "Zen" }, heading: { $: "em", children: "Go ahead" }, guidance: { $: "span", children: "I am listening." }, note: { $: "span", children: "On" }, $label: "node words" },
      { levels: [0.1, 0.5, 1, 1.5, -1], $label: "your levels while listening (clamped)" },
      { levels: [0.2, 0.4, 0.6, 0.4, 0.3, 0.5, 0.2], state: "responding", $label: "your levels while responding" },
      { levels: [0.2, 0.4], state: "thinking", $label: "your levels while thinking: dots" },
      { levels: [0.2, 0.4], muted: true, $label: "your levels while muted: dots" },
      { levels: [0.2, 0.4], state: "ready", $label: "your levels while ready: the microphone" },
      { onMutedChange: undefined, onStart: undefined, onDone: undefined, onInterrupt: undefined, onEnd: undefined, $label: "no handlers" },
      { class: "card-voice", id: "dropped", style: { color: "red" }, "data-testid": "conversation", $label: "class and data-* reach the root" },
    ],
  },
} satisfies ParitySpec;
