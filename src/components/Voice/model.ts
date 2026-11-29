import type { IconName } from "../../icons/generated/names";
import type { ZenLabels } from "../_shared/labels";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";

/*
 * Voice's framework-free part (web core, plan docs/research/code-languages-plan-2026-10-03.md §3.C): the states, Figma's
 * sample takes and signal bars, what VoiceRecorder and AiVoiceConversation draw for a state (the waveform, the main
 * action, the words), the bar sizes, and the loudness of a frame of microphone samples (useVoiceLevels). React's
 * Voice.tsx and useVoiceLevels.ts and the Vue port all draw from it.
 */

/** The media query under which the sample waveform and the voice signal hold still (Figma's still frames). */
export const VOICE_REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/* ── Voice Recorder ─────────────────────────────────────────────────────────────────────────────── */

export type VoiceRecorderState = "ready" | "recording" | "paused";

/** Figma's waveform of a take in progress: 56 levels. */
const SAMPLE_TAKE = [8, 16, 12, 25, 18, 32, 44, 28, 18, 38, 54, 40, 26, 14, 22, 46, 62, 48, 34, 20, 12, 30, 48, 36, 20, 14, 28, 40, 56, 68, 50, 34, 22, 42, 58, 44, 32, 18, 26, 48, 64, 42, 24, 16, 36, 52, 38, 22, 12, 20, 36, 26, 16, 10, 18, 8].map((px) => px / 80);
const FLAT_TAKE = Array.from({ length: 56 }, () => 4 / 80);

/**
 * More of the same take, so the sample can scroll without a visible repeat: speech at the waveform's 7 bars a second —
 * words of 3–8 bars that swell and fade, a quiet bar or two between them, a breath now and then — from a fixed seed, so
 * every recorder draws the same take. It ends quiet, as Figma's sample starts, so the loop has no seam.
 */
function speechTake(bars: number, seed: number) {
  let state = seed;
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 2 ** 32; };
  const take: number[] = [];
  while (take.length < bars - 2) {
    const word = 3 + Math.floor(random() * 6);
    const peak = 0.3 + random() * 0.55;
    for (let index = 0; index < word; index += 1) take.push(0.08 + peak * Math.sin(((index + 0.5) / word) * Math.PI) * (0.65 + random() * 0.35));
    const gap = random() < 0.2 ? 3 + Math.floor(random() * 3) : 1 + Math.floor(random() * 2);
    for (let index = 0; index < gap; index += 1) take.push(0.05 + random() * 0.07);
  }
  return [...take.slice(0, bars - 2), 0.08, 0.06];
}
/** One loop of the moving sample: Figma's 56 bars first (the first frame is Figma's), then 23 seconds more. */
const SAMPLE_LOOP = [...SAMPLE_TAKE, ...speechTake(104, 15084)];

/** A waveform bar's height for a level (0–1, clamped), as a share of the waveform's box. */
export const voiceBarHeight = (level: number) => `${Math.max(0, Math.min(1, level)) * 100}%`;

/** VoiceRecorder's main action for a state: Record (Ready), Pause (Recording), Resume (Paused), and the handler it runs. */
export type VoiceRecorderMain = { icon: IconName; label: string; action: "record" | "pause" | "resume" };

/**
 * What VoiceRecorder draws for a state: the waveform (a flat line when ready; else your levels, or Figma's sample take,
 * which loops while recording or paused when motion is allowed), the main action, the status badge and the guidance.
 */
export function voiceRecorderModel({ state, levels, moving, labels }: { state: VoiceRecorderState; levels?: readonly number[]; moving: boolean; labels: ZenLabels }) {
  const ready = state === "ready";
  // Without your levels the sample take moves as a live recorder does (paused, it holds still where it stopped).
  const loop = !ready && !levels && moving;
  const wave = ready ? FLAT_TAKE : levels ?? (loop ? SAMPLE_LOOP : SAMPLE_TAKE);
  const main: VoiceRecorderMain = state === "recording"
    ? { icon: "icon-pause-solid", label: labels.voicePause, action: "pause" }
    : state === "paused"
      ? { icon: "icon-microphone-solid", label: labels.voiceResume, action: "resume" }
      : { icon: "icon-microphone-solid", label: labels.voiceRecord, action: "record" };
  const guidance = state === "recording" ? labels.voiceRecordingGuidance : state === "paused" ? labels.voicePausedGuidance : labels.voiceReadyGuidance;
  const badge = state === "recording" ? labels.voiceRecording : state === "paused" ? labels.voicePaused : labels.voiceReady;
  return { ready, loop, wave, main, guidance, badge };
}

/* ── AI Voice Conversation ─────────────────────────────────────────────────────────────────────── */

export type AiVoiceState = "ready" | "listening" | "thinking" | "responding";

/** Figma's voice signal bars (px of the 96px circle): 5 while listening, 7 while responding. */
const LISTENING_LEVELS = [12, 28, 44, 32, 16];
const RESPONDING_LEVELS = [22, 40, 28, 52, 34, 44, 20];

/** A voice signal bar's size for a height in px of the 96px circle (4–96). */
export const aiVoiceLevelSize = (px: number) => `${Math.max(4, Math.min(96, px))}px`;

/** AiVoiceConversation's main action for a state: Start talking, Done speaking or Interrupt, and the handler it runs. */
export type AiVoiceMain = { icon: IconName; label: string; action: "start" | "done" | "interrupt" };

/**
 * What AiVoiceConversation draws for a state: the voice signal's bars (dots when muted while listening, or thinking),
 * whether they move on their own, the main action, the badge, and the default heading, guidance, speaker and note.
 */
export function aiVoiceModel({ state, levels, muted, labels }: { state: AiVoiceState; levels?: readonly number[]; muted: boolean; labels: ZenLabels }) {
  const ready = state === "ready";
  // Muted while it is your turn: the microphone hears nothing, so the signal rests as dots and the words say why.
  const silent = state === "listening" && muted;
  const thinking = state === "thinking";
  const shown = levels?.map((level) => level * 96) ?? (state === "responding" ? RESPONDING_LEVELS : LISTENING_LEVELS);
  // Muted while listening, or thinking (no one speaks): the voice rests as dots.
  const bars = silent || thinking ? LISTENING_LEVELS.map(() => 4) : shown;
  // Without your levels the bars move like speech (voice.css; still under reduced motion).
  const live = !ready && !silent && !thinking && !levels;
  const main: AiVoiceMain = state === "listening"
    ? { icon: "icon-stop-solid", label: labels.voiceDoneSpeaking, action: "done" }
    : state === "responding" || thinking
      ? { icon: "icon-microphone-line", label: labels.voiceInterrupt, action: "interrupt" }
      : { icon: "icon-microphone-solid", label: labels.voiceStartTalking, action: "start" };
  const status = state === "listening" ? labels.voiceListening : state === "responding" ? labels.voiceResponding : thinking ? labels.voiceThinking : labels.voiceReady;
  const heading = state === "listening" ? labels.voiceListeningHeading : state === "responding" ? labels.voiceRespondingHeading : thinking ? labels.voiceThinkingHeading : labels.voiceReadyHeading;
  const guidance = silent ? labels.voiceMutedGuidance : state === "listening" ? labels.voiceListeningGuidance : state === "responding" ? labels.voiceRespondingGuidance : thinking ? labels.voiceThinkingGuidance : labels.voiceReadyConversationGuidance;
  const speaker = state === "listening" ? labels.voiceYouLive : state === "responding" ? labels.voiceAssistantSpoken : thinking ? labels.voiceYouSaid : labels.voiceTrySaying;
  const note = ready ? labels.voiceMicOffNote : muted ? labels.voiceMutedNote : labels.voiceConnectedNote;
  return { ready, silent, thinking, bars, live, main, status, heading, guidance, speaker, note };
}

/* ── useVoiceLevels ────────────────────────────────────────────────────────────────────────────── */

export type VoiceLevelsOptions = {
  /** How many levels to keep, oldest first: 56 for VoiceRecorder (Figma's 8-second window), 5 for AiVoiceConversation
   *  while listening (7 while responding). Default 56. */
  bars?: number;
  /** Levels a second. Default 7, the recorder's waveform speed. */
  rate?: number;
  /** Hold the levels still (a paused take): no new level comes in until it is false again. */
  paused?: boolean;
};

/** Silence and full scale in dBFS: a level is the frame's loudness between them. */
const FLOOR_DB = -60;

/** The loudness of one frame of samples, 0–1: its RMS in dBFS, from −60 (silence) to 0 (full scale). */
export function voiceLevelOf(samples: Float32Array): number {
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  const rms = Math.sqrt(sum / Math.max(1, samples.length));
  const db = 20 * Math.log10(Math.max(rms, 1e-8));
  return Math.max(0, Math.min(1, (db - FLOOR_DB) / -FLOOR_DB));
}
