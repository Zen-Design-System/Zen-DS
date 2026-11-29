/**
 * Wave 4, group 3: VoiceRecorder and AiVoiceConversation (tests/vue-behaviour/harness.ts). The parent keeps each
 * component's state (reactState / vueState), as an app's recorder or voice session does; no step asks for the
 * microphone. The handlers record without the click event React's buttons hand them (their type is `() => void`).
 * SheetTable is static (no sorting, selection or row clicks): the SSR harness covers it.
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import type { AiVoiceState, VoiceRecorderState } from "../../../src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

/** What the recorder shows for each state: the take's clock and the waveform window's times. */
const take = (state: VoiceRecorderState) => (state === "ready"
  ? { elapsed: "00:00.00", start: "00:00", end: "00:00" }
  : { elapsed: state === "paused" ? "00:24.18" : "00:12.40", start: "00:04", end: "00:12" });

type Conversation = { state: AiVoiceState; muted: boolean };

export const scenarios: Scenario[] = [
  {
    name: "VoiceRecorder: record, pause, resume, finish, then record and discard",
    react: (record) => reactState<VoiceRecorderState>("ready", (state, set) => (
      <R.VoiceRecorder state={state} {...take(state)} input="Built-in microphone" format="48 kHz · Mono"
        onRecord={() => { record("record"); set("recording"); }}
        onPause={() => { record("pause"); set("paused"); }}
        onResume={() => { record("resume"); set("recording"); }}
        onFinish={() => { record("finish"); set("ready"); }}
        onDiscard={() => { record("discard"); set("ready"); }} />
    )),
    vue: (record) => vueState<VoiceRecorderState>("ready", (state, set) => h(V.VoiceRecorder, {
      state, ...take(state), input: "Built-in microphone", format: "48 kHz · Mono",
      onRecord: () => { record("record"); set("recording"); },
      onPause: () => { record("pause"); set("paused"); },
      onResume: () => { record("resume"); set("recording"); },
      onFinish: () => { record("finish"); set("ready"); },
      onDiscard: () => { record("discard"); set("ready"); },
    })),
    steps: [
      { click: 'button[aria-label="Record"]' },
      { click: 'button[aria-label="Pause"]' },
      { click: 'button[aria-label="Resume"]' },
      { click: 'button[aria-label="Finish"]' },
      { click: 'button[aria-label="Record"]' },
      { click: 'button[aria-label="Discard"]' },
    ],
  },
  {
    name: "VoiceRecorder: Pause by keyboard, then Resume is off without its handler (a take at its limit); Finish",
    react: (record) => reactState<VoiceRecorderState>("recording", (state, set) => (
      <R.VoiceRecorder state={state} {...take(state)}
        onPause={() => { record("pause"); set("paused"); }}
        onFinish={() => { record("finish"); set("ready"); }}
        onDiscard={() => { record("discard"); set("ready"); }} />
    )),
    vue: (record) => vueState<VoiceRecorderState>("recording", (state, set) => h(V.VoiceRecorder, {
      state, ...take(state),
      onPause: () => { record("pause"); set("paused"); },
      onFinish: () => { record("finish"); set("ready"); },
      onDiscard: () => { record("discard"); set("ready"); },
    })),
    // Tab reaches Discard, then Pause; Enter pauses, which leaves the main action without a handler (no onResume), so it
    // turns off. Finish still ends the take.
    steps: [{ press: "{Tab}" }, { press: "{Tab}" }, { press: "{Enter}" }, { click: 'button[aria-label="Finish"]' }],
  },
  {
    name: "AiVoiceConversation: start, mute and unmute, done, interrupt while thinking, end",
    react: (record) => reactState<Conversation>({ state: "ready", muted: false }, (voice, set) => (
      <R.AiVoiceConversation state={voice.state} muted={voice.muted} transcript={voice.state === "ready" ? "“Help me plan a calm start to my day.”" : "Help me plan a calm start to my day…"}
        onMutedChange={(muted) => { record("mutedChange", muted); set({ ...voice, muted }); }}
        onStart={() => { record("start"); set({ ...voice, state: "listening" }); }}
        onDone={() => { record("done"); set({ ...voice, state: "thinking" }); }}
        onInterrupt={() => { record("interrupt"); set({ ...voice, state: "listening" }); }}
        onEnd={() => { record("end"); set({ state: "ready", muted: false }); }} />
    )),
    vue: (record) => vueState<Conversation>({ state: "ready", muted: false }, (voice, set) => h(V.AiVoiceConversation, {
      state: voice.state, muted: voice.muted, transcript: voice.state === "ready" ? "“Help me plan a calm start to my day.”" : "Help me plan a calm start to my day…",
      onMutedChange: (muted: boolean) => { record("mutedChange", muted); set({ ...voice, muted }); },
      onStart: () => { record("start"); set({ ...voice, state: "listening" }); },
      onDone: () => { record("done"); set({ ...voice, state: "thinking" }); },
      onInterrupt: () => { record("interrupt"); set({ ...voice, state: "listening" }); },
      onEnd: () => { record("end"); set({ state: "ready", muted: false }); },
    })),
    steps: [
      { click: 'button[aria-label="Start talking"]' },
      // From the main action back to Mute by keyboard; Space presses it (aria-pressed and the Pressed look), then again.
      { press: "{Shift>}{Tab}{/Shift}" },
      { press: " " },
      { press: " " },
      { click: 'button[aria-label="Done speaking"]' },
      { click: 'button[aria-label="Interrupt"]' },
      { click: 'button[aria-label="End"]' },
    ],
  },
];

describeBehaviour("sheet-voice", scenarios);
