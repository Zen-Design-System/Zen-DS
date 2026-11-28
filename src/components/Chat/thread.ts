/*
 * ChatThread's scroll pinning (DOM only, part of the web core): React's ChatThread and the Vue port run it after each
 * render of the thread's messages.
 */

/** The element that actually scrolls the thread: the thread itself, or its nearest scrollable ancestor (a screen / panel). */
const scrollerOf = (el: HTMLElement) => {
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (/(auto|scroll)/.test(overflowY) && node.scrollHeight > node.clientHeight) return node;
  }
  return null;
};

/** What a thread remembers between renders: the reader's last input and position, and the messages it has seen. */
export interface ChatThreadPinState {
  pinned: boolean;
  /** The reader's last input and scroll position outlive each run, which re-runs whenever the messages change. */
  inputAt: number;
  lastTop: number;
  /** Whether the thread sat at its end at the last pin or scroll: an input unpins only a thread the reader had already
   * left, not one a photo or reaction row has just grown a moment before it is re-pinned. */
  atEnd: boolean;
  /** The newest message's key and every key seen, to tell the reader's own new message from older history loading. */
  newestKey: string | null;
  seenKeys: Set<string>;
}

export const createChatThreadPinState = (): ChatThreadPinState => ({ pinned: true, inputAt: Number.NEGATIVE_INFINITY, lastTop: 0, atEnd: true, newestKey: null, seenKeys: new Set<string>() });

/**
 * Opens at the latest message and stays pinned to the bottom when new messages arrive — unless the reader has scrolled up
 * (more than 48px from the bottom), in which case their position is kept. It pins again whenever the messages change size
 * after the first layout (a ResizeObserver on the thread and its messages: web fonts settling, photos decoding, a reaction
 * row appearing) and once `document.fonts.ready` resolves, so a thread never opens a few pixels above its last message.
 * Run it after each render of the messages; it returns the cleanup for the next run.
 */
export function pinChatThread(el: HTMLElement, state: ChatThreadPinState): () => void {
  // The element that scrolls can change after the first layout (the thread only overflows once the fonts load), so it is
  // looked up again on every pin and the reader's position is tracked on whichever one it is.
  let scroller: HTMLElement | null = null;
  const inputs = ["wheel", "touchstart", "touchmove", "pointerdown", "keydown", "focusin"] as const;
  // An input while the thread is away from its end (a click on an older message, Tab into it, a scrollbar drag) means the
  // reader is there: unpin, so a re-render (a new message, a call card flipping) no longer snaps the thread, and an open
  // message menu with it, to the bottom (2026-10-02).
  const onInput = () => {
    state.inputAt = performance.now();
    if (!state.atEnd) state.pinned = false;
  };
  // Only the reader moving up (a scroll within a second of their wheel, touch, pointer, key or focus input) leaves the end.
  // Text reflowing as the fonts load, photos decoding or scroll anchoring keeping a message in place move it with no
  // input: those must not unpin the thread.
  const onScroll = () => {
    if (!scroller) return;
    const top = scroller.scrollTop;
    state.atEnd = scroller.scrollHeight - top - scroller.clientHeight < 48;
    if (state.atEnd) state.pinned = true;
    else if (top < state.lastTop && performance.now() - state.inputAt < 1000) state.pinned = false;
    state.lastTop = top;
  };
  const listen = (node: HTMLElement | null, on: boolean) => {
    if (!node) return;
    const method = on ? "addEventListener" : "removeEventListener";
    node[method]("scroll", onScroll, { passive: true });
    inputs.forEach((name) => node[method](name, onInput, { passive: true }));
  };
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => pin());
  const pin = () => {
    const next = scrollerOf(el);
    if (next !== scroller) {
      listen(scroller, false);
      if (scroller && scroller !== el) observer?.unobserve(scroller);
      scroller = next;
      listen(scroller, true);
      // A screen or panel that scrolls the thread can change size on its own (a composer growing under it).
      if (scroller && scroller !== el) observer?.observe(scroller);
    }
    if (!scroller) return;
    if (state.pinned) scroller.scrollTop = scroller.scrollHeight;
    state.lastTop = scroller.scrollTop;
    state.atEnd = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 48;
  };
  if (observer) [el, ...Array.from(el.children)].forEach((node) => observer.observe(node));
  // The reader's own new message brings the thread back to its end, wherever they had scrolled. Only a real append counts:
  // the last message is one never seen before and the previous newest is now right above it, so older history loading,
  // a removed last message or an Undo that puts one back keep the reader's place. Messages are told apart by their
  // `id` (data-message-id), else by their text.
  const messages = Array.from(el.querySelectorAll(":scope > .zen-chat-message"));
  const keyOf = (message: Element) => message.getAttribute("data-message-id") ?? message.textContent ?? "";
  const last = messages.at(-1);
  if (last) {
    const appended = state.newestKey !== null && messages.length > 1 && keyOf(messages[messages.length - 2]) === state.newestKey;
    if (appended && !state.seenKeys.has(keyOf(last)) && last.getAttribute("data-side") === "you") state.pinned = true;
    state.newestKey = keyOf(last);
  }
  messages.forEach((message) => state.seenKeys.add(keyOf(message)));
  pin();
  let live = true;
  void document.fonts?.ready.then(() => { if (live) requestAnimationFrame(() => { if (live) pin(); }); });
  return () => { live = false; observer?.disconnect(); listen(scroller, false); };
}
