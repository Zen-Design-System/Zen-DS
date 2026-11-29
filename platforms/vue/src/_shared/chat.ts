import { inject, type InjectionKey, type VNodeChild } from "vue";
import type { ChatDevice, ChatDomain } from "@zen-ds/core";

/*
 * Chat's contexts (React: Chat.tsx ChatMessageContext and ChatDeviceContext), read at render time. ChatMessage provides
 * the message a file / call / photo / voice card sits in (Business cards take its time inside); ChatThread provides its
 * device (desktop threads add the hover toolbar beside each bubble).
 */
export interface ChatMessageContext {
  domain: ChatDomain;
  /** The message's time, drawn inside a Business card (fresh vnodes on every call). */
  time?: () => VNodeChild;
}

export const chatMessageKey: InjectionKey<() => ChatMessageContext> = Symbol("zen-chat-message");
export const chatDeviceKey: InjectionKey<() => ChatDevice> = Symbol("zen-chat-device");

/** The enclosing message's domain and time; a Social message without a time outside any message. */
export const useChatMessage = (): (() => ChatMessageContext) => inject(chatMessageKey, () => ({ domain: "social" }));
/** The enclosing thread's device; mobile outside a thread. */
export const useChatDevice = (): (() => ChatDevice) => inject(chatDeviceKey, () => "mobile");
