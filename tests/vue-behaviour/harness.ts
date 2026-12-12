// Behaviour parity of the Vue port (Code view P4, user 2026-11-28): one scenario renders the same screen with React and
// with Vue, plays the same clicks and keys on each, and after every step compares the DOM and the events the screen
// received. The SSR harness (tools/code-languages/vue-parity.mjs) compares first renders; this compares what happens next.
import { createElement, useState, type ReactElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { createApp, defineComponent, h, shallowRef, type PropType, type VNode } from "vue";
import { userEvent } from "vitest/browser";
import { canonicalIds, serialize, type CanonicalNode } from "../../tools/code-languages/canonical-html.mjs";
import { ZenProvider as ReactZenProvider } from "../../src/index";
import { ZenProvider as VueZenProvider } from "../../platforms/vue/src/index";

/** What a screen's handlers call: the event's name and its arguments. */
export type Record = (event: string, ...args: unknown[]) => void;

/**
 * One user action. `click`, `hover` and `upload` act on the `nth` element (from 0) that matches the selector inside the
 * screen, or in what the screen portalled into <body>; `press` sends keys to the focused element (Vitest's keyboard
 * syntax: `{ArrowRight}`, `{Shift>}{Enter}{/Shift}`, text); `wait` lets timers run (a hover tooltip's delay, a toast's
 * timeout). A scenario focuses with a click or `{Tab}`, never with element.focus(): what `:focus-visible` (and so a
 * tooltip on keyboard focus) sees then depends only on the scenario's own steps. After a click the pointer moves away;
 * after a hover it stays.
 */
export type Step = (
  | { click: string; nth?: number }
  | { hover: string; nth?: number }
  | { press: string }
  | { upload: string; files: string[]; nth?: number }
  | { wait: number }
) & {
  /** `false`: the screen right after this step is not compared, because it lasts only until a timer that a loaded
   *  runner can pass before the snapshot (a dismissed toast's row stays "closing" for TOAST_EXIT_FALLBACK_MS, 600 ms;
   *  gate 2026-12-04: Vue's had already gone). Its events go into the next step's snapshot, which compares as usual. */
  compare?: false;
};

/** State a scenario's screen keeps (a controlled component's parent), the same in both libraries. */
function ReactState<T>({ initial, render }: { initial: T; render: (value: T, set: (next: T) => void) => ReactElement }) {
  const [value, setValue] = useState(initial);
  return render(value, setValue);
}
export const reactState = <T,>(initial: T, render: (value: T, set: (next: T) => void) => ReactElement) =>
  createElement(ReactState as (props: { initial: T; render: typeof render }) => ReactElement, { initial, render });

const VueState = defineComponent({
  props: {
    initial: { type: null as unknown as PropType<unknown> },
    render: { type: Function as PropType<(value: unknown, set: (next: unknown) => void) => VNode>, required: true },
  },
  setup(props) {
    const value = shallowRef(props.initial);
    return () => props.render(value.value, (next) => { value.value = next; });
  },
});
export const vueState = <T,>(initial: T, render: (value: T, set: (next: T) => void) => VNode) =>
  h(VueState, { initial, render: render as (value: unknown, set: (next: unknown) => void) => VNode });

export interface Scenario {
  name: string;
  react: (record: Record) => ReactElement;
  vue: (record: Record) => VNode;
  steps: Step[];
}

/** After each click the pointer rests here, so no hover tooltip opens on one side only while the steps run. */
let parking: HTMLElement | undefined;
function park() {
  if (!parking?.isConnected) {
    parking = document.createElement("div");
    // Above the scrim a modal lays over the page, at the top left: the iframe's bottom right can sit outside what the
    // Vitest page shows, and Playwright then waits for it to come into view until the test times out (AlertBanner's
    // first park waited 14.5 s on CI, #454).
    parking.setAttribute("style", "position: fixed; left: 0; top: 0; width: 8px; height: 8px; z-index: 2147483647");
    document.body.append(parking);
  }
  // An open modal makes the rest of the page inert, this spot too: the pointer then stays where the click left it.
  if (parking.closest("[inert]")) return;
  return userEvent.hover(parking);
}

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
/** Two frames: React's and Vue's updates, their post-patch watchers and effects, and the focus moves they make. */
async function settle() {
  await frame();
  await frame();
}

export function describeValue(value: unknown): string {
  if (value instanceof Event) return `Event(${value.type})`;
  // React hands its handlers a synthetic event around the DOM's.
  if (value && typeof value === "object" && "nativeEvent" in value && value.nativeEvent instanceof Event) return `Event(${value.nativeEvent.type})`;
  if (value instanceof File) return `File(${value.name})`;
  if (Array.isArray(value)) return `[${value.map(describeValue).join(", ")}]`;
  if (value && typeof value === "object") return JSON.stringify(value, (_key, inner) => (typeof inner === "function" ? undefined : inner));
  return JSON.stringify(value) ?? String(value);
}

export function describeStep(step: Step) {
  if ("press" in step) return `press ${step.press}`;
  if ("wait" in step) return `wait ${step.wait} ms`;
  const at = (selector: string) => `${step.nth ? `${step.nth + 1}th ` : ""}${selector}`;
  if ("click" in step) return `click ${at(step.click)}`;
  if ("hover" in step) return `hover ${at(step.hover)}`;
  return `upload ${step.files.join(", ")} to ${at(step.upload)}`;
}

/**
 * An element as the comparison sees it. Form controls show their live `value` and `checked` (React keeps the `value`
 * attribute in step with a controlled input, Vue does not; neither attribute is what the user sees; a textarea's text
 * child is the same kind of default, which React keeps in step too), the focused element says so, and comments (Vue's
 * fragment anchors, React's Suspense marks) do not count.
 */
function treeOf(node: Node): CanonicalNode | string | null {
  if (node.nodeType === Node.TEXT_NODE) return node.nodeValue ?? "";
  if (!(node instanceof Element)) return null;
  const control = node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement || node instanceof HTMLSelectElement;
  const attrs: [string, string][] = [...node.attributes]
    .filter((attr) => !(control && (attr.name === "value" || attr.name === "checked")))
    .map((attr) => [attr.name.toLowerCase(), attr.value]);
  if (control) attrs.push([".value", node.value]);
  if (node instanceof HTMLInputElement && (node.type === "checkbox" || node.type === "radio")) attrs.push([".checked", String(node.checked)]);
  if (node instanceof HTMLInputElement && node.indeterminate) attrs.push([".indeterminate", "true"]);
  if (node === document.activeElement) attrs.push([".focused", "true"]);
  return { tag: node.tagName.toLowerCase(), attrs, children: node instanceof HTMLTextAreaElement ? [] : childrenOf(node.childNodes) };
}

function childrenOf(nodes: Iterable<Node>) {
  const children: (CanonicalNode | string)[] = [];
  for (const node of nodes) {
    const child = treeOf(node);
    if (child === null) continue;
    const last = children[children.length - 1];
    // React may split one text into several nodes; the text is what counts.
    if (typeof child === "string" && typeof last === "string") children[children.length - 1] = last + child;
    else children.push(child);
  }
  return children;
}

/** The screen, anything it portalled into <body>, and the events since the last snapshot. */
function snapshot(host: HTMLElement, before: Set<Element>, events: string[]) {
  const portalled = [...document.body.children].filter((element) => element !== host && element !== parking && !before.has(element));
  const tree: CanonicalNode = { tag: "#root", attrs: [], children: [...childrenOf(host.childNodes), ...childrenOf(portalled)] };
  canonicalIds(tree);
  const focus = document.activeElement === document.body || !document.activeElement ? "<body>" : host.contains(document.activeElement) ? "in the screen" : "outside the screen";
  // A test frame without the page's focus gets no keys: say so, or such a step only shows as a screen that did not change.
  const frameFocus = document.hasFocus() ? "" : " (the test frame has no focus)";
  return [...serialize(tree), `— focus: ${focus}${frameFocus}`, `— events: ${events.length ? events.join(" · ") : "none"}`].join("\n");
}

/** The screen first, then what it portalled (a menu's items, a dialog's buttons). */
function find(host: HTMLElement, before: Set<Element>, selector: string, nth = 0) {
  const roots = [host, ...[...document.body.children].filter((element) => element !== host && element !== parking && !before.has(element))];
  const element = roots.flatMap((root) => [...root.querySelectorAll<HTMLElement>(selector)])[nth];
  if (!element) throw new Error(`No ${nth ? `${nth + 1}th ` : ""}element matches ${selector}`);
  return element;
}

async function perform(host: HTMLElement, before: Set<Element>, step: Step) {
  if ("press" in step) {
    // Playwright types into the page's focused frame. Vitest focuses the test frame first only while nothing in it holds
    // focus; a frame that lost the page's focus with an element still focused (the page keeps the frames of earlier test
    // files) would send the keys elsewhere.
    if (!document.hasFocus()) window.focus();
    return userEvent.keyboard(step.press);
  }
  if ("wait" in step) return new Promise<void>((resolve) => setTimeout(resolve, step.wait));
  if ("upload" in step) return userEvent.upload(find(host, before, step.upload, step.nth), step.files.map((name) => new File(["Zen"], name, { type: "text/plain" })));
  if ("hover" in step) return userEvent.hover(find(host, before, step.hover, step.nth));
  await userEvent.click(find(host, before, step.click, step.nth));
  await park();
}

/** Renders the scenario with one library and returns a snapshot before the first step and after each step. */
export async function play(scenario: Scenario, side: "react" | "vue") {
  await park();
  // Both sides start in a test frame that has the page's focus. A test file's new frame starts without it, and a Tab out of
  // the last control leaves it, so React's run and Vue's could otherwise start differently (a first {Tab} then went
  // elsewhere on one side only under load: top-navigation-menu, review, gate 2026-12-03).
  if (!document.hasFocus()) window.focus();
  // Inter loaded before the screen mounts: React plays first in a test file's new frame, and a layer measured while the
  // font still loads (an icon tooltip's width) sits elsewhere than the same layer Vue measures once it has loaded
  // (top-navigation-menu under load: left 390px vs 388.5px).
  await Promise.all([...document.fonts].map((face) => face.load()));
  const before = new Set(document.body.children);
  const host = document.createElement("div");
  host.setAttribute("style", "padding: 24px; width: 480px");
  document.body.append(host);
  const events: string[] = [];
  const record: Record = (event, ...args) => { events.push(`${event}(${args.map(describeValue).join(", ")})`); };
  // React's warnings are console.error, which fails every test (tests/setup.ts); Vue's fail this one.
  const vueWarnings: string[] = [];
  let unmount: () => void;
  if (side === "react") {
    const root = createRoot(host);
    flushSync(() => root.render(createElement(ReactZenProvider, null, scenario.react(record))));
    unmount = () => root.unmount();
  } else {
    const app = createApp({ render: () => h(VueZenProvider, null, { default: () => scenario.vue(record) }) });
    app.config.warnHandler = (message) => { vueWarnings.push(message); };
    app.mount(host);
    unmount = () => app.unmount();
  }
  const snapshots: string[] = [];
  try {
    await settle();
    snapshots.push(snapshot(host, before, events.splice(0)));
    for (const step of scenario.steps) {
      await perform(host, before, step);
      await settle();
      snapshots.push(step.compare === false ? "(not compared)" : snapshot(host, before, events.splice(0)));
    }
  } finally {
    unmount();
    host.remove();
  }
  if (vueWarnings.length) throw new Error(`Vue warned:\n${vueWarnings.join("\n")}`);
  return snapshots;
}
