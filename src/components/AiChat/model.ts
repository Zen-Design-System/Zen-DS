/*
 * AI Chat's framework-free part (the web core, src/core): what the Chat-Field draws for its text and handlers, its keys,
 * and the bubble's thinking state. React's AiChat.tsx and the Vue port both draw from it.
 */
import type { ZenLabels } from "../_shared/labels";

/** Figma AI/Chat-Field Style: Default (Input fill + Effect/Input) · Surface (Surface + Shadow/Bottom/Level-1) · Liquid Glass. */
export type AiChatFieldStyle = "default" | "surface" | "liquid-glass";

/** The field's one primary action: Stop while it answers, Send while there is text, else Voice mode. */
export type AiChatFieldPrimary = "stop" | "send" | "voice";

export type AiChatFieldModelInput = {
  text: string;
  /** The caller's placeholder (the prompt's accessible name too). */
  placeholder?: string;
  listening: boolean;
  busy: boolean;
  /** A Voice action is given (`onVoiceMode`, else `onVoice`). */
  voiceMode: boolean;
  labels: ZenLabels;
};

/** What the Chat-Field draws for its text, state and handlers. */
export function aiChatFieldModel({ text, placeholder, listening, busy, voiceMode, labels }: AiChatFieldModelInput) {
  // Dictation (State=Voice) shows Listening… in the prompt; the field's accessible name stays the prompt's own.
  const prompt = placeholder ?? labels.askAnything;
  const typing = text.trim().length > 0;
  // Figma's one primary slot: Stop while it answers, Send while there is text, else Voice mode.
  const primary: AiChatFieldPrimary = busy ? "stop" : typing || !voiceMode ? "send" : "voice";
  return { prompt, placeholder: listening ? labels.listening : prompt, typing, long: text.length > 48 || text.includes("\n"), primary };
}

/** The keys the prompt reads, and whether the IME is composing. */
export type AiChatFieldKeyEvent = { key: string; shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean; isComposing: boolean };

/**
 * What a key in the prompt does: Enter sends (Shift+Enter adds a line); Tab accepts and Escape clears only while the app
 * passes the handler (there is something to accept or clear) — otherwise Tab moves focus as in any field and Escape does
 * nothing. Tab keeps the guess and still moves focus (into the proposed UI when it is next): never a keyboard trap.
 */
export function aiChatFieldKeyAction(event: AiChatFieldKeyEvent, { canAccept, canClear }: { canAccept: boolean; canClear: boolean }): "submit" | "accept" | "clear" | null {
  if (event.isComposing) return null;
  if (event.key === "Enter" && !event.shiftKey) return "submit";
  if (event.key === "Tab" && canAccept && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey) return "accept";
  if (event.key === "Escape" && canClear) return "clear";
  return null;
}

/**
 * The whole field is the prompt's hit area: a click or tap on the padding, the placeholder or the gaps between the
 * controls types into the prompt (caret at the end); the buttons keep their own action. True when `target` is one of
 * those controls.
 */
export const isAiChatFieldControl = (target: EventTarget | null) =>
  typeof Element !== "undefined" && target instanceof Element && Boolean(target.closest("button, a, input, select, textarea, [role='button']"));

/** The bubble's state: the thinking dots (AI only: `thinking`, or `streaming` before any text) and its root attributes. */
export function aiChatBubbleModel({ side, streaming, thinking, empty }: { side: "you" | "ai"; streaming: boolean; thinking: boolean; empty: boolean }) {
  const dots = side === "ai" && (thinking || (streaming && empty));
  return {
    dots,
    attributes: {
      "data-side": side,
      "data-streaming": streaming && !dots ? "true" : undefined,
      "data-thinking": dots ? "true" : undefined,
      "aria-busy": streaming || dots || undefined,
    },
  };
}
