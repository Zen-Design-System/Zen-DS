import type { File, Node } from "@babel/types";
import { jsxText, parseShapes, type Parse } from "./snippet";

/*
 * The Vue emitter (Code view P3, plan docs/research/code-languages-plan-2026-10-03.md §3.A and §4): a React snippet — a
 * playground's code or an example file, both inside the portable subset (P2b) — becomes a Vue 3 single-file component
 * on @zen-ds/vue. One snippet, one SFC:
 *
 *   useState → ref · a value derived from state → computed · useId → useId · useRef on an element → a template ref
 *   (`.current` → `.value`, a Zen component's root through `$el`) · a plain useRef → `{ current }`, and so is one handed
 *   on (kept in data, passed to a function or to a component of the snippet's own), which a function ref fills
 *   `cond && <X/>`, `a ? <X/> : <Y/>` → v-if / v-else · `.map(…)`, `Array.from(…, …)` → v-for (a list item's early
 *   return → v-if / v-else) · an early return of the component (`if (!order) return <List/>`) → a screen under v-if
 *   a node prop (`leading={<DockIcon/>}`) → a slot of the same name · `onX` → `@x` · `setX(v)` → `x = v` (a handler that
 *   reads the state after setting it reads a copy taken first, React's value of the render)
 *   a helper that returns JSX (`const line = (w) => <SkeletonText …/>`), at module level or in the component, or a const
 *   holding JSX → drawn where it is used; JSX as a value (data such as a Table column's `cell`, a handler's argument, a
 *   helper that runs code first) → h() calls, drawn with `<component :is>` where the markup shows it
 *   a component of the snippet's own → a functional component (h()), or defineComponent when it has state
 *   `let x; if (…) x = <A/>; else x = <B/>` → one value (v-if branches, or a computed)
 *
 * Anything outside that (an effect, a ref the emitter cannot follow) makes the snippet "not translatable": the Code view
 * says so in words; it never shows half a translation. What the package exports, and each component's props, emits and
 * slots, come from platforms/vue/code-language.json (written by vue-parity.mjs --write).
 */

export type VueComponentApi = {
  /** The Vue component's props (React names). */
  props: string[];
  /** Its emits (`remove` for React's `onRemove`). */
  emits: string[];
  /** Its named slots (React's node props). */
  slots: string[];
  /** Every prop the React component documents, so one the port lacks is told apart from an HTML attribute. */
  react: string[];
};
export type VueApi = { exports: string[]; components: Record<string, VueComponentApi> };
/**
 * `free`: names the snippet uses but never declares — a playground's code is an excerpt (`onClick={share}`), as its
 * React is; a type check declares them, an example (a whole module) has none.
 */
export type VueEmit = { ok: true; code: string; free: string[] } | { ok: false; reason: string };

class Untranslatable extends Error {}
const fail = (reason: string): never => {
  throw new Untranslatable(reason);
};

/** Emits the Vue SFC for a React snippet, or the reason it cannot be translated. */
export function emitVue(parse: Parse, code: string, api: VueApi): VueEmit {
  try {
    const emitter = new Emitter(parse, code, api);
    return { ok: true, code: emitter.run(), free: emitter.freeNames() };
  } catch (error) {
    if (error instanceof Untranslatable) return { ok: false, reason: error.message };
    throw error;
  }
}

/* ── AST helpers ───────────────────────────────────────────────────────────────────────────────────────────────────── */

type AnyNode = Node & Record<string, unknown>;
const META = new Set(["loc", "start", "end", "extra", "leadingComments", "trailingComments", "innerComments", "range", "type"]);
/** Keys that hold TypeScript types: not code, so never rewritten. */
const TYPE_KEYS = new Set(["typeAnnotation", "typeParameters", "typeArguments", "returnType", "superTypeParameters"]);

function childNodes(node: AnyNode): Array<[string, AnyNode]> {
  const out: Array<[string, AnyNode]> = [];
  for (const [key, value] of Object.entries(node)) {
    if (META.has(key) || TYPE_KEYS.has(key)) continue;
    if (Array.isArray(value)) {
      for (const item of value) if (item && typeof item === "object" && typeof (item as AnyNode).type === "string") out.push([key, item as AnyNode]);
    } else if (value && typeof value === "object" && typeof (value as AnyNode).type === "string") out.push([key, value as AnyNode]);
  }
  return out;
}

/** React's event types as the DOM names them: a Vue handler gets the DOM event (the element type argument goes). */
const DOM_EVENT_TYPES: Record<string, string> = {
  MouseEvent: "MouseEvent", KeyboardEvent: "KeyboardEvent", FocusEvent: "FocusEvent", PointerEvent: "PointerEvent", DragEvent: "DragEvent",
  WheelEvent: "WheelEvent", TouchEvent: "TouchEvent", ClipboardEvent: "ClipboardEvent", UIEvent: "UIEvent", ChangeEvent: "Event", FormEvent: "Event", SyntheticEvent: "Event",
};

const isJsx = (node: AnyNode | null | undefined): boolean => !!node && (node.type === "JSXElement" || node.type === "JSXFragment");
/** True when JSX appears anywhere under `node`. */
const hasJsx = (node: AnyNode): boolean => isJsx(node) || childNodes(node).some(([, child]) => hasJsx(child));
const isFunction = (node: AnyNode) => node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression" || node.type === "FunctionDeclaration" || node.type === "ObjectMethod";
const isEmpty = (node: AnyNode) => node.type === "NullLiteral" || node.type === "BooleanLiteral" || (node.type === "Identifier" && node.name === "undefined");
const nameOf = (node: AnyNode) => node.name as string;

/** Names a pattern declares (`x`, `[a, b]`, `{ a, b: c }`). */
function patternNames(node: AnyNode | null | undefined, out: string[] = []): string[] {
  if (!node) return out;
  if (node.type === "Identifier") out.push(nameOf(node));
  else if (node.type === "ArrayPattern") (node.elements as AnyNode[]).forEach((element) => patternNames(element, out));
  else if (node.type === "ObjectPattern") for (const property of node.properties as AnyNode[]) patternNames(property.type === "RestElement" ? (property.argument as AnyNode) : (property.value as AnyNode), out);
  else if (node.type === "AssignmentPattern") patternNames(node.left as AnyNode, out);
  else if (node.type === "RestElement") patternNames(node.argument as AnyNode, out);
  return out;
}

/** The names a function declares for its body: its parameters and every const/let/var/function inside it. */
function functionScope(fn: AnyNode): Set<string> {
  const names = new Set<string>();
  for (const param of fn.params as AnyNode[]) patternNames(param).forEach((name) => names.add(name));
  const visit = (node: AnyNode) => {
    if (node !== fn && isFunction(node)) {
      if (node.type === "FunctionDeclaration" && node.id) names.add(nameOf(node.id as AnyNode));
      return;
    }
    if (node.type === "VariableDeclarator") patternNames(node.id as AnyNode).forEach((name) => names.add(name));
    childNodes(node).forEach(([, child]) => visit(child));
  };
  visit(fn.body as AnyNode);
  return names;
}

/** True when an Identifier at `key` of `parent` reads a binding (not a property name, a declaration or a label). */
function isReference(parent: AnyNode | null, key: string): boolean {
  if (!parent) return true;
  switch (parent.type) {
    case "MemberExpression":
    case "OptionalMemberExpression":
      return key !== "property" || Boolean(parent.computed);
    case "ObjectProperty":
    case "ObjectMethod":
    case "ClassMethod":
    case "ClassProperty":
      return key !== "key" || Boolean(parent.computed);
    case "VariableDeclarator":
      return key !== "id";
    case "ArrowFunctionExpression":
    case "FunctionExpression":
    case "FunctionDeclaration":
      return key !== "params" && key !== "id";
    case "CatchClause":
      return key !== "param";
    case "LabeledStatement":
    case "BreakStatement":
    case "ContinueStatement":
      return false;
    case "ArrayPattern":
    case "ObjectPattern":
    case "RestElement":
    case "AssignmentPattern":
      return key === "right";
    default:
      return true;
  }
}

/** A string literal in single quotes (attribute values are double-quoted). */
const singleQuoted = (value: string) => `'${value.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, "\\n")}'`;
const kebab = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const attributeText = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
/** An expression put in place of a name: a name or a property read as it is, anything else in parentheses. */
const grouped = (code: string) => (/^[\w$]+(?:(?:\?\.|\.)[\w$]+|\[[\w$.'"]+\])*$/.test(code) || /^`[^`]*`$/.test(code) ? code : `(${code})`);

/** React DOM prop names → the HTML attributes Vue writes. */
const DOM_ATTRIBUTES: Record<string, string> = {
  className: "class", htmlFor: "for", tabIndex: "tabindex", readOnly: "readonly", autoFocus: "autofocus", autoComplete: "autocomplete",
  maxLength: "maxlength", minLength: "minlength", colSpan: "colspan", rowSpan: "rowspan", srcSet: "srcset", crossOrigin: "crossorigin",
  spellCheck: "spellcheck", contentEditable: "contenteditable", inputMode: "inputmode", enterKeyHint: "enterkeyhint", dateTime: "datetime",
  noValidate: "novalidate", accessKey: "accesskey", autoPlay: "autoplay", playsInline: "playsinline", referrerPolicy: "referrerpolicy",
  strokeWidth: "stroke-width", strokeLinecap: "stroke-linecap", strokeLinejoin: "stroke-linejoin", fillRule: "fill-rule", clipRule: "clip-rule",
};
/** React event props whose DOM event is not their lowercase name. */
const DOM_EVENTS: Record<string, string> = { onDoubleClick: "dblclick" };
/** Zen fields whose native `onChange` lands on a text box: React calls it on every keystroke, which is the DOM's `input`. */
const TEXT_FIELDS = new Set(["InputField", "TextAreaField", "NumberField", "DateField", "ColorField", "HeadingField", "Search"]);
/** React's `onChange` on a text box is the DOM's `input` event (`change` waits for the box to lose focus). */
const changeIsInput = (tag: string, attributes: AnyNode[]) => {
  if (tag === "textarea" || TEXT_FIELDS.has(tag)) return true;
  if (tag !== "input") return false;
  const type = attributes.find((attribute) => attribute.type === "JSXAttribute" && nameOf(attribute.name as AnyNode) === "type")?.value as AnyNode | undefined;
  return !(type?.type === "StringLiteral" && ["checkbox", "radio", "file"].includes(type.value as string));
};
/**
 * The DOM event type a React event prop's handler receives (`onKeyDown` → KeyboardEvent). A click is Vue's (and the
 * DOM's) PointerEvent, which a handler hands on to an element's `onClick` as it receives it.
 */
const domEventType = (name: string) =>
  /^onKey/.test(name) ? "KeyboardEvent" : /^on(Focus|Blur)/.test(name) ? "FocusEvent" : /^on(Pointer|Click$|ContextMenu$|AuxClick$)/.test(name) ? "PointerEvent"
    : /^on(Drag|Drop)/.test(name) ? "DragEvent" : /^onTouch/.test(name) ? "TouchEvent" : /^onWheel/.test(name) ? "WheelEvent"
      : /^on(DoubleClick|Mouse)/.test(name) ? "MouseEvent" : "Event";

/** JavaScript's and the browser's own names: never a snippet's free name. */
const GLOBALS = new Set([
  "undefined", "NaN", "Infinity", "globalThis", "window", "document", "navigator", "console", "Math", "JSON", "Date", "Intl", "Number", "String",
  "Boolean", "Array", "Object", "Promise", "Set", "Map", "WeakMap", "RegExp", "Error", "Symbol", "BigInt", "parseInt", "parseFloat", "isNaN",
  "encodeURIComponent", "decodeURIComponent", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "URL",
  "structuredClone", "alert", "confirm", "fetch", "HTMLElement", "Event", "KeyboardEvent", "MouseEvent", "performance",
]);

/* ── the template, as a tree before it is printed ──────────────────────────────────────────────────────────────────── */

type TElement = { kind: "element"; tag: string; attrs: string[]; children: TNode[]; before: string[] };
type TNode = TElement | { kind: "text"; text: string } | { kind: "comment"; text: string };

const element = (tag: string, attrs: string[] = [], nodes: TNode[] = []): TElement => ({ kind: "element", tag, attrs, children: nodes, before: [] });
const isConditional = (node: TElement) => node.attrs.some((attr) => /^v-(if|else|for)/.test(attr));

/** One element takes the directive itself; several nodes, text or an element with one already go in a <template>. */
function withDirective(nodes: TNode[], directive: string): TNode[] {
  const drawn = nodes.filter((node) => node.kind !== "comment");
  const single = drawn.length === 1 && drawn[0].kind === "element" && !isConditional(drawn[0]) ? drawn[0] : null;
  if (single) {
    single.attrs.unshift(directive);
    return nodes;
  }
  return [element("template", [directive], nodes)];
}

/** Escapes JSX text for a Vue template (a `<` or a `{{` would start a tag or an interpolation). */
const templateText = (text: string) => text.replace(/&(?=[#a-zA-Z0-9]+;)/g, "&amp;").replace(/</g, "&lt;").replace(/\{\{/g, "{{ '{{' }}");
/** A JSX comment as an HTML comment (`--` cannot appear inside one). */
const commentText = (raw: string) => raw.replace(/^\s*\*?\s?/gm, "").trim().replace(/\s*\n\s*/g, " ").replace(/--/g, "—");

function printTemplate(nodes: TNode[], depth: number, lines: string[]) {
  const pad = "  ".repeat(depth);
  for (const node of nodes) {
    if (node.kind === "comment") { lines.push(`${pad}<!-- ${node.text} -->`); continue; }
    if (node.kind === "text") { lines.push(`${pad}${node.text}`); continue; }
    for (const comment of node.before) lines.push(`${pad}<!-- ${comment} -->`);
    const oneLine = `<${node.tag}${node.attrs.map((attr) => ` ${attr}`).join("")}`;
    const head = pad.length + oneLine.length > 110 && node.attrs.length > 1 ? `<${node.tag}\n${node.attrs.map((attr) => `${pad}  ${attr}`).join("\n")}\n${pad}` : oneLine;
    const broken = head !== oneLine;
    if (!node.children.length) { lines.push(`${pad}${head}${broken ? "/>" : " />"}`); continue; }
    // Text inside: the content stays on one line, so the template adds no space JSX would not have.
    if (node.children.some((child) => child.kind === "text")) {
      const inner: string[] = [];
      printTemplate(node.children, 0, inner);
      lines.push(`${pad}${head}>${inner.join("")}</${node.tag}>`);
      continue;
    }
    lines.push(`${pad}${head}>`);
    printTemplate(node.children, depth + 1, lines);
    lines.push(`${pad}</${node.tag}>`);
  }
}

/* ── render functions: JSX kept as a value becomes h() calls, printed within a line width ──────────────────────────── */

/**
 * `atom`: code as written (`base`: the indentation of its first line in the source, so its other lines move with it) ·
 * `call`: `head(args)` · `list`: `[…]` or `{ … }` · `pair`: `key: value` · `arrow`: `head => body`.
 */
type Doc =
  | { kind: "atom"; text: string; base: number }
  | { kind: "call"; head: string; args: Doc[] }
  | { kind: "list"; open: "[" | "{"; items: Doc[] }
  | { kind: "pair"; key: string; value: Doc }
  | { kind: "arrow"; head: string; body: Doc }
  | { kind: "cond"; test: string; then: Doc; otherwise: Doc };

const WIDTH = 120;
const atom = (text: string, base = 0): Doc => ({ kind: "atom", text, base });

function flatDoc(doc: Doc): string {
  switch (doc.kind) {
    case "atom": return doc.text;
    case "call": return `${doc.head}(${doc.args.map(flatDoc).join(", ")})`;
    case "list": {
      const items = doc.items.map(flatDoc).join(", ");
      return doc.open === "[" ? `[${items}]` : items ? `{ ${items} }` : "{}";
    }
    case "pair": return `${doc.key}: ${flatDoc(doc.value)}`;
    case "arrow": return `${doc.head} => ${flatDoc(doc.body)}`;
    case "cond": return `${doc.test} ? ${flatDoc(doc.then)} : ${flatDoc(doc.otherwise)}`;
  }
}

/** `doc` printed at `column` of a line indented by `indent`: on one line when it fits, else broken at its outer brackets. */
function printDoc(doc: Doc, indent: number, column: number): string {
  const pad = (depth: number) => " ".repeat(depth);
  if (doc.kind === "atom") {
    const shift = indent - doc.base;
    return doc.text.split("\n").map((line, index) => (index === 0 ? line : shift >= 0 ? pad(shift) + line : line.replace(new RegExp(`^ {0,${-shift}}`), ""))).join("\n");
  }
  const one = flatDoc(doc);
  if (!one.includes("\n") && column + one.length <= WIDTH) return one;
  switch (doc.kind) {
    case "pair": return `${doc.key}: ${printDoc(doc.value, indent, column + doc.key.length + 2)}`;
    case "arrow": return `${doc.head} => ${printDoc(doc.body, indent, column + doc.head.length + 4)}`;
    case "cond": {
      const then = printDoc(doc.then, indent, column + doc.test.length + 3);
      const end = then.includes("\n") ? then.length - then.lastIndexOf("\n") - 1 : column + doc.test.length + 3 + then.length;
      return `${doc.test} ? ${then} : ${printDoc(doc.otherwise, indent, end + 3)}`;
    }
    case "list": {
      if (!doc.items.length) return one;
      const items = doc.items.map((item) => `${pad(indent + 2)}${printDoc(item, indent + 2, indent + 2)},`);
      return `${doc.open}\n${items.join("\n")}\n${pad(indent)}${doc.open === "[" ? "]" : "}"}`;
    }
    case "call": {
      // The last argument hugs the call (`h(Tag, { … }, {` … `})`) when the ones before it fit on the line.
      const last = doc.args[doc.args.length - 1];
      const head = `${doc.head}(${doc.args.slice(0, -1).map((arg) => `${flatDoc(arg)}, `).join("")}`;
      if (last && (last.kind === "list" || last.kind === "arrow" || last.kind === "call") && !head.includes("\n") && column + head.length < WIDTH - 10) {
        return `${head}${printDoc(last, indent, column + head.length)})`;
      }
      const args = doc.args.map((arg) => `${pad(indent + 2)}${printDoc(arg, indent + 2, indent + 2)},`);
      return `${doc.head}(\n${args.join("\n")}\n${pad(indent)})`;
    }
  }
}

/** A string literal: double quotes in the script, single quotes in a template attribute. */
const quoted = (value: string, single: boolean) => (single ? singleQuoted(value) : JSON.stringify(value));
/** A key of an object literal: as it is when it is a name, else quoted (`"aria-label"`). */
const objectKey = (key: string, single: boolean) => (/^[A-Za-z_$][\w$]*$/.test(key) ? key : quoted(key, single));
const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** Zen types the Vue package names otherwise (React's StepperStep is a type and a component; Vue's type is the data's). */
const TYPE_RENAMES: Record<string, string> = { StepperStep: "StepperStepData" };
/** Zen hooks that only read what a provider gives (Vue's inject): a component calling only these needs no state of its own. */
const INJECTED_HOOKS = new Set(["useToast", "useZen"]);
/** Zen hooks whose Vue composable gives a computed ref (React's gives the value), and the name the script keeps it by. */
const REF_HOOKS: Record<string, string> = { useAppShell: "appShell", useZenLabels: "labels", useZenLocale: "locale", useVoiceLevels: "levels", useCalendarDevice: "device" };
/** Zen composables that take their arguments as refs or getters (React's hook reads them again on every render): each
 *  argument is passed as a getter, so the composable follows it (`useVoiceLevels(() => stream.value, () => ({ … }))`). */
const GETTER_HOOKS = new Set(["useVoiceLevels"]);
/** Array methods that change the array they are called on (`rows.push(total)` while building `rows`). */
const MUTATORS = new Set(["push", "unshift", "splice", "sort", "reverse", "fill", "set", "add", "delete"]);
/** TypeScript nodes that hold code (the rest are types). */
const TS_EXPRESSIONS = new Set(["TSAsExpression", "TSSatisfiesExpression", "TSNonNullExpression", "TSTypeAssertion", "TSInstantiationExpression", "TSParameterProperty", "TSEnumDeclaration", "TSEnumMember"]);
/** Browser names a Vue template cannot read (it reaches only Math, Date, JSON, Intl… and the component's own names). */
const TEMPLATE_UNREACHABLE = new Set([
  "window", "document", "navigator", "location", "localStorage", "sessionStorage", "globalThis", "setTimeout", "clearTimeout", "setInterval",
  "clearInterval", "requestAnimationFrame", "cancelAnimationFrame", "fetch", "alert", "confirm", "structuredClone", "URL", "Promise", "WeakMap",
  "performance",
]);
/** React's types and the Vue types that stand for them (imported from "vue"). */
const VUE_TYPES: Record<string, string> = {
  RefObject: "Ref", MutableRefObject: "Ref", CSSProperties: "CSSProperties", ReactNode: "VNode", ReactElement: "VNode",
};
/**
 * React's ReactNode in data is what Vue's data types take (README): text or a vnode, never VNodeChild, whose nested arrays
 * make `ref()` unwrap without end. (A component of the snippet's own takes ReactNode props as slots.)
 */
const DATA_NODE = "VNode | string | number | boolean | null | undefined";
/** The element type a DOM tag's handlers see as `currentTarget` (React types it from the tag; Vue gives an EventTarget). */
const ELEMENT_TYPES: Record<string, string> = {
  video: "HTMLVideoElement", audio: "HTMLAudioElement", input: "HTMLInputElement", textarea: "HTMLTextAreaElement", select: "HTMLSelectElement",
  button: "HTMLButtonElement", a: "HTMLAnchorElement", form: "HTMLFormElement", img: "HTMLImageElement", div: "HTMLDivElement",
  // Zen fields, whose DOM listeners Vue puts on their native control, as React's do.
  InputField: "HTMLInputElement", NumberField: "HTMLInputElement", DateField: "HTMLInputElement", ColorField: "HTMLInputElement", Search: "HTMLInputElement",
  TextAreaField: "HTMLTextAreaElement",
};

/* ── the emitter ───────────────────────────────────────────────────────────────────────────────────────────────────── */

type Edit = { start: number; end: number; text: string };
type Mode = "script" | "template";
/**
 * Names the template reads as another expression: a list item's local const, a helper's parameter (`subst`); and a
 * helper's parameter given markup (`panel("files", <List …/>)`), drawn where the helper draws it (`nodes`); the names
 * the lists around this point give their items (`aliases`: `v-for="p in people"` makes `p` the item there).
 */
type Context = {
  subst: Map<string, string>;
  nodes?: Map<string, { node: AnyNode; context: Context }>;
  aliases?: Set<string>;
  /** Inside a function the template holds (a handler, a slot of h()): TypeScript forgets what a v-if proved there. */
  inFunction?: boolean;
  /** Paths a condition around this point proved set (`product.was` in `product.was ? <del>…</del> : null`). */
  pending?: Set<string>;
  /** Such paths proved outside the function this point is in: TypeScript forgot them, so reads say `!`. */
  crossed?: Set<string>;
};
/** A name or a property path (`product.was`), as a condition and a read both write it; null for anything else. */
function pathOf(node: AnyNode): string | null {
  if (node.type === "Identifier") return nameOf(node);
  if ((node.type === "MemberExpression" || node.type === "OptionalMemberExpression") && !node.computed) {
    const object = pathOf(node.object as AnyNode);
    return object ? `${object}.${nameOf(node.property as AnyNode)}` : null;
  }
  return null;
}
/** True when a statement always leaves the block (`return`, `throw`, …). */
function exits(node: AnyNode): boolean {
  if (["ReturnStatement", "ThrowStatement", "BreakStatement", "ContinueStatement"].includes(node.type)) return true;
  const body = node.type === "BlockStatement" ? (node.body as AnyNode[]) : [];
  return body.length > 0 && exits(body[body.length - 1]);
}
/** The context inside a function: what conditions outside it proved is forgotten by TypeScript there. */
const enterFunction = (context: Context): Context => ({ ...context, inFunction: true, crossed: new Set([...(context.crossed ?? []), ...(context.pending ?? [])]), pending: undefined });
/**
 * The context of a branch a condition guards: the paths it proves set. A path proven through a const of the component
 * (`running` for `percent !== null`) is marked `!…`: TypeScript followed that alias in React, not through Vue's computed.
 */
const guarded = (context: Context, paths: string[]): Context => {
  if (!paths.length) return context;
  const seen = paths.filter((path) => !path.startsWith("!"));
  const unseen = paths.filter((path) => path.startsWith("!")).map((path) => path.slice(1));
  return { ...context, pending: new Set([...(context.pending ?? []), ...seen]), crossed: unseen.length ? new Set([...(context.crossed ?? []), ...unseen]) : context.crossed };
};
/** A module-level helper drawn where it is used: its parameters (`rest`: the last gathers the remaining arguments), its
 *  local consts and the markup it returns. */
type Macro = { params: string[]; defaults: Array<AnyNode | null>; rest: boolean; locals: AnyNode[]; body: AnyNode };

/** True when an expression is markup a template can draw: JSX, a condition between JSX, a list of JSX (`.map`). */
function markupish(node: AnyNode): boolean {
  if (isJsx(node)) return true;
  // A branch without JSX is text (`loading ? <SkeletonText/> : formatMoney(amount)`).
  if (node.type === "ConditionalExpression") return hasJsx(node) && [node.consequent as AnyNode, node.alternate as AnyNode].every((branch) => markupish(branch) || !hasJsx(branch));
  if (node.type === "LogicalExpression" && node.operator === "&&") return markupish(node.right as AnyNode);
  if (node.type === "ParenthesizedExpression") return markupish(node.expression as AnyNode);
  if (node.type === "ArrayExpression") return (node.elements as AnyNode[]).length > 0 && (node.elements as AnyNode[]).every((item) => item && isJsx(item));
  if (node.type === "CallExpression" && ((node.callee as AnyNode).property as AnyNode | undefined)?.name === "map") {
    const callback = (node.arguments as AnyNode[])[0];
    return Boolean(callback && isFunction(callback) && returnsMarkup(callback));
  }
  return false;
}
/** True when a function (or its last `return`) gives markup. */
function returnsMarkup(fn: AnyNode): boolean {
  const body = fn.body as AnyNode;
  if (body.type !== "BlockStatement") return markupish(body);
  const statements = body.body as AnyNode[];
  const last = statements[statements.length - 1];
  return last?.type === "ReturnStatement" && Boolean(last.argument) && markupish(last.argument as AnyNode);
}
/**
 * What a function returns: "vnode" when every return is an element (or nothing), "mixed" when some return markup and
 * others may be text, null when none returns markup.
 */
function returnsVnodes(fn: AnyNode): "vnode" | "mixed" | null {
  const body = fn.body as AnyNode;
  const values: AnyNode[] = [];
  const walk = (node: AnyNode) => {
    if (node !== fn && isFunction(node)) return;
    if (node.type === "ReturnStatement") values.push((node.argument as AnyNode | null) ?? ({ type: "NullLiteral" } as AnyNode));
    childNodes(node).forEach(([, child]) => walk(child));
  };
  if (body.type === "BlockStatement") walk(body);
  else values.push(body);
  if (!values.some((value) => markupish(value))) return null;
  return values.every((value) => isJsx(value) || isEmpty(value)) ? "vnode" : "mixed";
}
/** A const a template draws where it is used: markup, or a helper (an arrow) returning it. */
const drawsMarkup = (init: AnyNode) => (init.type === "ArrowFunctionExpression" ? returnsMarkup(init) : markupish(init));

const LIBRARY = "@zen-ds/react";
const NONE: Context = { subst: new Map() };

/** A component of the snippet's own (`function PersonAvatar({ person }) { … }`), written as a Vue component in the script. */
type LocalComponent = {
  /** Its props (React names), in order: the template binds them by these names. */
  props: string[];
  /** Props that take markup (`children` → `default`, a `ReactNode` prop → its slot): Vue gives them as slots. */
  slots: Map<string, string>;
  /** React 19's `ref` prop (Vue's `elementRef`): what it reaches inside, an element or a Zen component. */
  refKind?: "element" | "component";
  /** Generic (`function FilterChip<T extends string>`): a use infers `T` from its props, its listeners included. */
  generic?: boolean;
  /** Slots typed as functions (`children: (narrow: boolean) => ReactNode`, a render prop): Vue's scoped slots. */
  scoped?: Set<string>;
  /** The types of the default render prop's arguments (`boolean`), which a caller's h() slot function is given. */
  renderPropTypes?: string[];
};
/** The name a component of the snippet's own takes React's `ref` prop by (Vue keeps `ref` for itself). */
const ELEMENT_REF = "elementRef";
type Scope = {
  setters: Map<string, string>; // setter → state
  reactive: Set<string>; // state and derived values (`.value` in the script)
  refs: Map<string, "element" | "component" | "value" | "object">;
  /** Names an early return proved set (`if (!order) return …`): the script reads them with `!`, as React's narrowing did. */
  narrowed: Set<string>;
};
const newScope = (): Scope => ({ setters: new Map(), reactive: new Set(), refs: new Map(), narrowed: new Set() });
/** What the component draws under a condition (`test`; null: otherwise), and the names that condition proves set. */
type Screen = { test: AnyNode | null; value: AnyNode; comments: string[]; narrowed: Set<string> };

/** The names a condition proves set (`x`, `x !== null`, `a && b`) when it is `truthy`, or when it is not (`!x`, `x == null`). */
function narrowing(test: AnyNode, truthy: boolean): string[] {
  if (test.type === "Identifier") return truthy ? [nameOf(test)] : [];
  if (test.type === "UnaryExpression" && test.operator === "!") return narrowing(test.argument as AnyNode, !truthy);
  if (test.type === "LogicalExpression" && test.operator === (truthy ? "&&" : "||")) return [...narrowing(test.left as AnyNode, truthy), ...narrowing(test.right as AnyNode, truthy)];
  const nothing = (node: AnyNode) => node.type === "NullLiteral" || (node.type === "Identifier" && node.name === "undefined");
  if (test.type === "BinaryExpression" && (test.left as AnyNode).type === "Identifier" && nothing(test.right as AnyNode)) {
    const equal = test.operator === "===" || test.operator === "==";
    const differs = test.operator === "!==" || test.operator === "!=";
    if ((equal && !truthy) || (differs && truthy)) return [nameOf(test.left as AnyNode)];
  }
  return [];
}

/** The literals a test compares one path to (`page === "a" || page === "b"`); null for any other test. */
function equalities(test: AnyNode): { path: string; values: unknown[] } | null {
  if (test.type === "LogicalExpression" && test.operator === "||") {
    const left = equalities(test.left as AnyNode);
    const right = equalities(test.right as AnyNode);
    return left && right && left.path === right.path ? { path: left.path, values: [...left.values, ...right.values] } : null;
  }
  const path = test.type === "BinaryExpression" && test.operator === "===" ? pathOf(test.left as AnyNode) : null;
  const value = test.right as AnyNode | undefined;
  return path && value && ["StringLiteral", "NumericLiteral", "BooleanLiteral"].includes(value.type) ? { path, values: [value.value] } : null;
}
/** True when `test` holding proves `other` false: both compare one path to literals, none in common. */
function excludes(test: AnyNode, other: AnyNode): boolean {
  const own = equalities(test);
  const theirs = equalities(other);
  return Boolean(own && theirs && own.path === theirs.path && !own.values.some((value) => theirs.values.includes(value)));
}

class Emitter {
  private source = "";
  private scope: Scope = newScope();
  private get setters() { return this.scope.setters; }
  private get reactive() { return this.scope.reactive; }
  private get refs() { return this.scope.refs; }
  private readonly library = new Set<string>();
  /** The snippet's own components, by name. */
  private readonly locals = new Map<string, LocalComponent>();
  /**
   * JSX helpers the template draws in place that script code calls too (a Table column's `cell` calling `avatar(p)`): each
   * is written into the script with h() calls where it stood. Name → its statement, and its text once written.
   */
  private readonly helperStatements = new Map<string, { statement: AnyNode; component: boolean }>();
  private readonly helperScript = new Map<string, string | null>();
  private readonly macros = new Map<string, Macro>();
  private readonly reactTypes = new Map<string, string>(); // local name → the type React exports
  /** Zen types Vue names otherwise (`StepperStep` → `StepperStepData`; `AvatarProps` → `InstanceType<typeof Avatar>["$props"]`). */
  private readonly typeRenames = new Map<string, string>();
  /** Parameters typed as a RefObject (`focus: RefObject<HTMLElement | null>`): Vue hands a Ref, read through `.value`. */
  private readonly refParams = new Set<string>();
  /** True while the component's props (defineProps) are written: a RefObject there is Vue's Ref. */
  private typingProps = false;
  /** Computed-ref hooks called inside an expression (`useAppShell()?.layout`) → the setup variable that holds the ref. */
  private hookVars = new Map<string, string>();
  private hookLinesWritten = new Set<string>();
  /** True when the component draws several screens (early returns); the declarators before the first of them. */
  private screensSplit = false;
  private readonly sharedDeclarators = new Set<AnyNode>();
  /** Statements that finish building a const (`rows.push(total)` after `const rows = …`), by its declarator. */
  private readonly mutations = new Map<AnyNode, AnyNode[]>();
  /** The component's consts that hold a condition (`running` → `percent !== null`). */
  private readonly conditions = new Map<string, AnyNode>();
  /** Fields the snippet's types declare as markup (`leading: ReactNode`), found once. */
  private nodeFields: Set<string> | null = null;
  /** The names destructured from such fields (`({ leading, ...row }) =>`). */
  private nodeBindings: Set<string> | null = null;
  /** The parameters refTypedParams finds, once known. */
  private refParamNames: Set<string> | null = null;
  /** The rest of a DOM-typed component's props (`...rest`), which holds React's children: see localComponent. */
  private restChildren: string | null = null;
  /** Every name the snippet declares (a template reads a browser name only when the snippet does not declare it). */
  private readonly declaredNames = new Set<string>();
  /** Names bound to values that hold vnodes (h() calls in the script): the markup draws them with `<component :is>`. */
  private readonly vnodeValues = new Map<string, "vnode" | "mixed">();
  /** Each declarator of the component's body → its statement (a helper written into the script keeps its comment). */
  private readonly declarations = new Map<AnyNode, AnyNode>();
  /** Module helpers a spread expanded (`avatarOf`): dropped from the script when nothing else calls them. */
  private readonly expandedHelpers = new Set<string>();
  /** A useRef's type argument (`HTMLTextAreaElement`), for the function ref that sets it from a list. */
  private readonly refTypes = new Map<string, string>();
  private readonly vueImports = new Set<string>();
  private readonly vueTypeImports = new Set<string>();
  /** React's Fragment as the snippet imports it (`<Fragment key>` in a list → `<template :key>`). */
  private fragment: string | null = null;
  /** Module-level values without JSX, by name. */
  private readonly values = new Map<string, AnyNode>();
  /** The if / else chains letChains turned into values (their markup is drawn elsewhere). */
  private readonly chainSources: AnyNode[] = [];

  /** True when a spread's object may hold `children`: React draws them, Vue's v-bind passes them as an attribute. */
  private spreadsChildren(node: AnyNode, seen = new Set<string>()): boolean {
    if (node.type === "ObjectProperty" && !node.computed && ((node.key as AnyNode).name === "children" || (node.key as AnyNode).value === "children")) return true;
    if (node.type === "CallExpression" || node.type === "Identifier") {
      const name = node.type === "Identifier" ? nameOf(node) : (node.callee as AnyNode).type === "Identifier" ? nameOf(node.callee as AnyNode) : null;
      const value = name ? this.values.get(name) : undefined;
      if (value && name && !seen.has(name)) { seen.add(name); if (this.spreadsChildren(value, seen)) return true; }
    }
    return childNodes(node).some(([, child]) => this.spreadsChildren(child, seen));
  }

  constructor(private readonly parse: Parse, private readonly code: string, private readonly api: VueApi) {}

  private program: AnyNode | null = null;
  /** Every comment in the snippet (Babel's list), so template expressions can leave them out. */
  private allComments: AnyNode[] = [];

  /** Names read somewhere in the snippet and declared nowhere in it (nor JavaScript's or the browser's own). */
  freeNames(): string[] {
    if (!this.program) return [];
    const declared = new Set<string>();
    const read = new Set<string>();
    const visit = (node: AnyNode, parent: AnyNode | null, key: string) => {
      // A type of the snippet's own is a declaration, not a read.
      if (node.type === "TSTypeAliasDeclaration" || node.type === "TSInterfaceDeclaration") { declared.add(nameOf(node.id as AnyNode)); return; }
      if (node.type === "ImportSpecifier" || node.type === "ImportDefaultSpecifier" || node.type === "ImportNamespaceSpecifier") declared.add(nameOf(node.local as AnyNode));
      if (node.type === "VariableDeclarator") patternNames(node.id as AnyNode).forEach((name) => declared.add(name));
      if (isFunction(node)) {
        if (node.id) declared.add(nameOf(node.id as AnyNode));
        (node.params as AnyNode[]).forEach((param) => patternNames(param).forEach((name) => declared.add(name)));
      }
      if (node.type === "CatchClause" && node.param) patternNames(node.param as AnyNode).forEach((name) => declared.add(name));
      if (node.type === "Identifier" && isReference(parent, key) && !(parent?.type === "JSXAttribute")) read.add(nameOf(node));
      for (const [childKey, child] of childNodes(node)) visit(child, node, childKey);
    };
    visit(this.program, null, "");
    return [...read].filter((name) => !declared.has(name) && !GLOBALS.has(name)).sort();
  }

  run(): string {
    let parsed: { ast: File; source: string };
    try {
      parsed = parseShapes(this.parse, this.code);
    } catch (error) {
      return fail(`the React code does not parse (${error instanceof Error ? error.message : String(error)})`);
    }
    this.source = parsed.source;
    this.program = parsed.ast.program as unknown as AnyNode;
    this.allComments = ((parsed.ast as unknown as { comments?: AnyNode[] }).comments ?? []);
    const imports: string[] = [];
    const moduleCode: string[] = [];
    const loose: AnyNode[] = [];
    let component: AnyNode | null = null;
    let componentComments = "";
    let props = "";
    let root: AnyNode | null = null;
    const markupComments: string[] = [];
    for (const statement of parsed.ast.program.body as AnyNode[]) {
      if (statement.type === "ImportDeclaration") {
        const line = this.importLine(statement);
        if (line) imports.push(line);
      } else if (statement.type === "ExportDefaultDeclaration" && (statement.declaration as AnyNode).type === "FunctionDeclaration") {
        component = statement.declaration as AnyNode;
        componentComments = this.comments(statement);
        const params = component.params as AnyNode[];
        if (params.length) {
          // Props a page passes (`{ headingLevel = 4 }: { headingLevel?: 2 | 4 }`) → defineProps, destructured as in React.
          const [param] = params;
          const annotation = param.typeAnnotation as AnyNode | undefined;
          if (params.length > 1 || param.type !== "ObjectPattern" || !annotation) fail("the component's props are not one typed object");
          this.typingProps = true;
          props = `const ${this.source.slice(param.start as number, annotation?.start as number).trim()} = defineProps<${this.typeCode(annotation?.typeAnnotation as AnyNode)}>();`;
          this.typingProps = false;
        }
      } else if (statement.type === "ExpressionStatement" && isJsx(statement.expression as AnyNode)) {
        root = statement.expression as AnyNode;
      } else if (!component && statement.type === "BlockStatement" && !(statement.body as AnyNode[]).length) {
        // `{/* … */}` above a playground's markup is a JSX comment, which reads as an empty block outside the markup.
        for (const comment of (statement.innerComments as AnyNode[] | undefined) ?? []) markupComments.push(commentText(comment.value as string));
      } else if (statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration") {
        fail("the file exports more than its example");
      } else {
        loose.push(statement);
      }
    }
    // A RefObject handed to a function (`show(next, focus: RefObject<HTMLElement | null>)`) is read through `.value`.
    const declare = (node: AnyNode) => {
      if (node.type === "VariableDeclarator") patternNames(node.id as AnyNode).forEach((name) => this.declaredNames.add(name));
      if (isFunction(node)) (node.params as AnyNode[]).forEach((param) => patternNames(param).forEach((name) => this.declaredNames.add(name)));
      if ((node.type === "FunctionDeclaration" || node.type === "ImportSpecifier" || node.type === "ImportDefaultSpecifier") && (node.id ?? node.local)) this.declaredNames.add(nameOf((node.id ?? node.local) as AnyNode));
      childNodes(node).forEach(([, child]) => declare(child));
    };
    declare(this.program);
    // A prop typed so (`scrollRef?: RefObject<HTMLElement | null> | "window"`) is one too.
    const isRefType = (type: AnyNode | undefined): boolean => {
      if (!type) return false;
      if (type.type === "TSUnionType") return (type.types as AnyNode[]).some(isRefType);
      const typeName = type.type === "TSTypeReference" ? (type.typeName as AnyNode) : null;
      return typeName?.type === "Identifier" && ["RefObject", "MutableRefObject"].includes(this.reactTypes.get(nameOf(typeName)) ?? "");
    };
    // Only the component's own props are Vue Refs (the snippet's code keeps React's `{ current }` objects).
    for (const param of (component?.params as AnyNode[] | undefined) ?? []) {
      const type = ((param.typeAnnotation as AnyNode | undefined)?.typeAnnotation as AnyNode | undefined);
      if (param.type === "ObjectPattern" && type?.type === "TSTypeLiteral") {
        for (const member of type.members as AnyNode[]) {
          const key = member.key as AnyNode | undefined;
          if (key?.type === "Identifier" && isRefType((member.typeAnnotation as AnyNode | undefined)?.typeAnnotation as AnyNode | undefined)) this.refParams.add(nameOf(key));
        }
      }
    }
    // An example: module code, then the component. A playground: statements (state), then the markup.
    let body = loose.map((statement) => ({ statement, narrowed: new Set<string>() }));
    let screens: Screen[] = [];
    if (component) {
      // The snippet's own components first: the markup and the script name them.
      for (const statement of loose) this.registerLocal(statement);
      for (const statement of loose) moduleCode.push(this.moduleStatement(statement));
      ({ body, screens } = this.screensOf((component.body as AnyNode).body as AnyNode[]));
    } else {
      if (!root) return fail("the snippet has no markup");
      screens = [{ test: null, value: root, comments: [], narrowed: new Set() }];
    }
    // The if / else chains that set a `let` hold markup too (`actions: <Button ref={newTaskRef}/>`): their refs are found there.
    this.collectBindings(body.map((entry) => entry.statement), [...screens.map((screen) => screen.value), ...this.chainSources]);
    const script = body.map((entry) => {
      this.scope.narrowed = entry.narrowed;
      return this.componentStatement(entry.statement);
    });
    const template: TNode[] = markupComments.map((text) => ({ kind: "comment" as const, text }));
    screens.forEach((screen, index) => {
      this.scope.narrowed = screen.narrowed;
      const comments = [...screen.comments, ...this.commentTexts(screen.value)].map((text) => ({ kind: "comment" as const, text }));
      const nodes = this.jsxValue(screen.value, guarded(NONE, [...screen.narrowed]));
      if (screens.length === 1) { template.push(...comments, ...nodes); return; }
      // An early return is a screen of its own: v-if, v-else-if, v-else.
      const directive = screen.test === null ? "v-else" : `${index ? "v-else-if" : "v-if"}="${this.attributeExpression(screen.test, NONE)}"`;
      template.push(...comments, ...withDirective(nodes.length ? nodes : [element("template")], directive));
    });
    this.scope.narrowed = new Set();
    // Helpers the script ended up keeping (a JSX helper a Table column calls) take their place in the module code.
    const module = moduleCode.map((text) => text.replace(/\u0000helper:(\w+)\u0000/g, (_match, name: string) => this.helperScript.get(name) ?? "")).filter(Boolean);
    const scriptText = script.map((text) => text.replace(/\u0000helper:(\w+)\u0000/g, (_match, name: string) => this.helperScript.get(name) ?? "")).filter(Boolean);
    const lines: string[] = [];
    printTemplate(template, 1, lines);
    // A module helper every spread expanded is not read any more.
    const read = (name: string, own: string) => new RegExp(`\\b${name}\\b`).test([...module.filter((text) => text !== own), ...scriptText, ...lines].join("\n"));
    const kept = module.filter((text) => ![...this.expandedHelpers].some((name) => new RegExp(`(^|\\n)const ${name}\\b`).test(text) && !read(name, text)));

    const head = [
      ...(this.vueImports.size ? [`import { ${[...this.vueImports].sort().join(", ")} } from "vue";`] : []),
      ...(this.vueTypeImports.size ? [`import type { ${[...this.vueTypeImports].sort().join(", ")} } from "vue";`] : []),
      ...imports,
    ];
    const sections = [head.join("\n"), kept.join("\n"), [componentComments, props, ...scriptText].filter(Boolean).join("\n")].filter((section) => section.trim());
    return `<script setup lang="ts">\n${sections.join("\n\n")}\n</script>\n\n<template>\n${lines.join("\n")}\n</template>\n`;
  }

  /**
   * The component's body as the statements its script keeps and the screens its markup draws. An early return
   * (`if (!order) { const groups = …; return <List/>; }`) is a screen of its own, drawn under v-if; its consts join the
   * script. Code after it knows what the return ruled out (`order` is set): `narrowed`, as React's narrowing did.
   */
  private screensOf(statements: AnyNode[]): { body: Array<{ statement: AnyNode; narrowed: Set<string> }>; screens: Screen[] } {
    const body: Array<{ statement: AnyNode; narrowed: Set<string> }> = [];
    const screens: Screen[] = [];
    let narrowed = new Set<string>();
    const blockOf = (node: AnyNode) => (node.type === "BlockStatement" ? (node.body as AnyNode[]) : [node]);
    const returns = (node: AnyNode) => {
      const block = blockOf(node);
      const last = block[block.length - 1];
      return last?.type === "ReturnStatement" && block.slice(0, -1).every((item) => item.type === "VariableDeclaration" || item.type === "FunctionDeclaration");
    };
    const screen = (test: AnyNode | null, node: AnyNode, inside: Set<string>, comments: string[]) => {
      const block = blockOf(node);
      for (const item of block.slice(0, -1)) body.push({ statement: item, narrowed: inside });
      const end = block[block.length - 1];
      const value = (end.argument as AnyNode | null) ?? ({ type: "NullLiteral" } as AnyNode);
      // Comments above a return inside an if describe that screen (the final return's stay with the code above it).
      screens.push({ test, value, comments: [...comments, ...(node === end ? [] : this.commentTexts(end))], narrowed: inside });
    };
    const chained = this.letChains(statements);
    statements.forEach((statement, index) => {
      const last = index === statements.length - 1;
      // `let content;` and the if / else chain that sets it: one value (a computed, or markup drawn under v-if).
      if (chained.has(statement)) {
        const chain = chained.get(statement);
        if (chain) body.push({ statement: chain, narrowed });
        return;
      }
      if (statement.type === "ReturnStatement") {
        if (!last) fail("the component returns before its end");
        if (!statement.argument) fail("the component does not end by returning its markup");
        screen(null, statement, narrowed, []);
        return;
      }
      if (statement.type === "IfStatement" && returns(statement.consequent as AnyNode)) {
        // if / else if / else, each branch returning a screen.
        let current: AnyNode | null = statement;
        let comments = this.commentTexts(statement);
        while (current?.type === "IfStatement") {
          if (!returns(current.consequent as AnyNode)) fail("the component runs a if statement while it renders");
          screen(current.test as AnyNode, current.consequent as AnyNode, new Set([...narrowed, ...narrowing(current.test as AnyNode, true)]), comments);
          narrowed = new Set([...narrowed, ...narrowing(current.test as AnyNode, false)]);
          comments = [];
          current = (current.alternate as AnyNode | null) ?? null;
        }
        if (current) {
          if (!returns(current)) fail("the component runs a if statement while it renders");
          if (!last) fail("the component returns before its end");
          screen(null, current, narrowed, []);
        }
        return;
      }
      if (last) fail("the component does not end by returning its markup");
      // `rows.push(total)` right after `const rows = …`: part of building that value.
      const call = statement.type === "ExpressionStatement" ? (statement.expression as AnyNode) : null;
      const callee = call?.type === "CallExpression" ? (call.callee as AnyNode) : null;
      const target = callee?.type === "MemberExpression" && (callee.object as AnyNode).type === "Identifier" ? nameOf(callee.object as AnyNode) : null;
      const owner = target ? body.map((entry) => entry.statement).reverse().find((item) => item.type === "VariableDeclaration" && (item.declarations as AnyNode[]).length === 1 && (((item.declarations as AnyNode[])[0].id as AnyNode).type === "Identifier") && nameOf((item.declarations as AnyNode[])[0].id as AnyNode) === target) : undefined;
      if (owner && MUTATORS.has(nameOf(callee?.property as AnyNode))) {
        const declarator = (owner.declarations as AnyNode[])[0];
        this.mutations.set(declarator, [...(this.mutations.get(declarator) ?? []), statement]);
        return;
      }
      if (!screens.length && statement.type === "VariableDeclaration") (statement.declarations as AnyNode[]).forEach((declarator) => this.sharedDeclarators.add(declarator));
      body.push({ statement, narrowed });
    });
    this.screensSplit = screens.length > 1;
    if (!screens.length || screens[screens.length - 1].test !== null) fail("the component does not end by returning its markup");
    // A name two screens declare would clash in the one script.
    const declared = new Set<string>();
    for (const { statement } of body) {
      const names = statement.type === "VariableDeclaration" ? (statement.declarations as AnyNode[]).flatMap((declarator) => patternNames(declarator.id as AnyNode)) : statement.type === "FunctionDeclaration" ? [nameOf(statement.id as AnyNode)] : [];
      for (const name of names) {
        if (declared.has(name)) fail(`two screens of the component declare ${name}`);
        declared.add(name);
      }
    }
    return { body, screens };
  }

  /* ── imports, comments, statements ── */

  private importLine(statement: AnyNode): string | null {
    const from = (statement.source as AnyNode).value as string;
    const specifiers = statement.specifiers as AnyNode[];
    const allType = statement.importKind === "type";
    if (from === "react") {
      for (const specifier of specifiers) {
        const name = nameOf((specifier.imported ?? specifier.local) as AnyNode);
        if (allType || specifier.importKind === "type") { this.reactTypes.set(nameOf(specifier.local as AnyNode), name); continue; }
        if (name === "Fragment") this.fragment = nameOf(specifier.local as AnyNode);
        else if (!["useState", "useId", "useRef"].includes(name)) fail(`React's ${name} has no Vue translation here`);
      }
      return null;
    }
    if (from === LIBRARY) {
      const names = specifiers.map((specifier) => {
        if (specifier.type !== "ImportSpecifier") return fail("@zen-ds/react is imported as a namespace");
        const imported = nameOf(specifier.imported as AnyNode);
        const local = nameOf(specifier.local as AnyNode);
        const isType = allType || specifier.importKind === "type";
        if (!isType) {
          if (!this.api.exports.includes(imported)) fail(`${imported} isn't in @zen-ds/vue yet`);
          this.library.add(local);
        } else {
          // A type Vue names otherwise: its data type (`StepperStep` → `StepperStepData`), or a component's props, which
          // the Vue package leaves to the component (`InstanceType<typeof Avatar>["$props"]`).
          const renamed = TYPE_RENAMES[imported];
          if (renamed) {
            this.typeRenames.set(local, renamed);
            return `${allType ? "" : "type "}${renamed}`;
          }
          const owner = /^(\w+)Props$/.exec(imported)?.[1];
          if (owner && this.api.components[owner]) {
            this.typeRenames.set(local, `InstanceType<typeof ${owner}>["$props"]`);
            return owner;
          }
        }
        return `${isType && !allType ? "type " : ""}${imported === local ? imported : `${imported} as ${local}`}`;
      });
      const unique = [...new Set(names)];
      return `import ${allType ? "type " : ""}{ ${unique.join(", ")} } from "@zen-ds/vue";`;
    }
    if (from.startsWith(`${LIBRARY}/`)) fail(`${from} has no Vue package yet`);
    return this.withComments(statement);
  }

  private comments(node: AnyNode): string {
    return ((node.leadingComments as AnyNode[] | undefined) ?? []).map((comment) => this.source.slice(comment.start as number, comment.end as number)).join("\n");
  }

  /** A node's comments for the template, `//` lines that run on joined into one comment. */
  private commentTexts(node: AnyNode): string[] {
    type Comment = { type: string; value: string; loc: { start: { line: number }; end: { line: number } } };
    const out: string[] = [];
    let previous: Comment | null = null;
    for (const comment of (node.leadingComments as Comment[] | undefined) ?? []) {
      const text = commentText(comment.value);
      const runsOn = previous?.type === "CommentLine" && comment.type === "CommentLine" && comment.loc.start.line === previous.loc.end.line + 1;
      if (runsOn) out[out.length - 1] += ` ${text}`;
      else out.push(text);
      previous = comment;
    }
    return out;
  }

  private withComments(node: AnyNode, text = this.source.slice(node.start as number, node.end as number)): string {
    const comments = this.comments(node);
    return comments ? `${comments}\n${text}` : text;
  }

  /**
   * A module-level statement: kept as is, unless it holds JSX — a constant (`const noData = <>…</>`) or a helper that
   * returns it (`const line = (width) => <SkeletonText …/>`), drawn where it is used.
   */
  private moduleStatement(statement: AnyNode): string {
    if (this.componentOf(statement)) return this.localComponent(statement);
    // Kept as is (data holding JSX with its JSX as h() calls); a helper's body is read again if its result is spread onto a
    // component (`children` inside).
    for (const declarator of (statement.declarations as AnyNode[] | undefined) ?? []) if ((declarator.id as AnyNode).type === "Identifier" && declarator.init) this.values.set(nameOf(declarator.id as AnyNode), declarator.init as AnyNode);
    // React's types become Vue's (`RefObject` → `Ref`); a JSX helper the code calls is kept too.
    if (!hasJsx(statement)) return this.withComments(statement, this.rewrite(statement, "script", NONE));
    const declarators = (statement.declarations as AnyNode[] | undefined) ?? [];
    const [declarator] = declarators;
    const init = declarator?.init as AnyNode | undefined;
    // Markup (`const noData = <>…</>`) or a helper returning it (`(width) => <SkeletonText …/>`) is drawn where it is used.
    if (statement.type === "VariableDeclaration" && declarators.length === 1 && (declarator.id as AnyNode).type === "Identifier" && init && drawsMarkup(init)) {
      const name = nameOf(declarator.id as AnyNode);
      if (this.macro(name, init)) {
        this.helperStatements.set(name, { statement, component: false });
        return `\u0000helper:${name}\u0000`;
      }
    }
    // Anything else holding JSX (a Table's columns, items with icons, a helper that runs code first) is a value: the
    // script keeps it, its JSX as h() calls; markup itself, or a helper returning it, is drawn with `<component :is>`.
    for (const item of declarators) this.noteVnode(item.id as AnyNode, item.init as AnyNode | null);
    if (statement.type === "FunctionDeclaration" && statement.id) this.noteVnode(statement.id as AnyNode, statement);
    return this.withComments(statement, this.rewrite(statement, "script", NONE));
  }

  /**
   * A value holding JSX (`const noData = <>…</>`) or a helper returning it (`(width) => <SkeletonText …/>`), drawn in place.
   * False when the helper cannot be drawn in a template (it runs code before its markup): the script keeps it as h().
   */
  private macro(name: string, init: AnyNode): boolean {
    if (init.type !== "ArrowFunctionExpression") {
      this.macros.set(name, { params: [], defaults: [], rest: false, locals: [], body: init });
      return true;
    }
    // A generic helper (`<T extends string>(options: T[], …)`) stays a function: drawn in place, its `T` would name no
    // type, while a call lets TypeScript infer it from the arguments.
    if (init.typeParameters) return false;
    const params = init.params as AnyNode[];
    // So does one that calls or tests a function it takes (a render prop, `trailing?.(item)`, `!trailing`): drawn in place,
    // it would call the caller's code, which a template holds only as an expression. One it only hands on
    // (`onClick={onClick}`) is drawn in place.
    const typeOf = (param: AnyNode) => ((param.type === "AssignmentPattern" ? (param.left as AnyNode) : param).typeAnnotation as AnyNode | undefined)?.typeAnnotation as AnyNode | undefined;
    const functions = params.filter((param) => typeOf(param)?.type === "TSFunctionType").map((param) => nameOf(param.type === "AssignmentPattern" ? (param.left as AnyNode) : param));
    let runs = false;
    const visit = (node: AnyNode, parent: AnyNode | null, key: string) => {
      if (node.type === "Identifier" && functions.includes(nameOf(node)) && isReference(parent, key) && parent?.type !== "JSXExpressionContainer") runs = true;
      childNodes(node).forEach(([childKey, child]) => visit(child, node, childKey));
    };
    if (functions.length) visit(init.body as AnyNode, null, "");
    if (runs) return false;
    const rest = params[params.length - 1]?.type === "RestElement";
    // `(size, status = false)`: a default stands in for an argument left out.
    const plain = (param: AnyNode) => param.type === "Identifier" || (param.type === "AssignmentPattern" && (param.left as AnyNode).type === "Identifier");
    if (!params.every((param, index) => plain(param) || (rest && index === params.length - 1 && (param.argument as AnyNode).type === "Identifier"))) return false;
    let body = init.body as AnyNode;
    let locals: AnyNode[] = [];
    if (body.type === "BlockStatement") {
      const statements = body.body as AnyNode[];
      const last = statements[statements.length - 1];
      if (!last || last.type !== "ReturnStatement" || !last.argument || statements.slice(0, -1).some((item) => item.type !== "VariableDeclaration" || item.kind !== "const")) return false;
      locals = statements.slice(0, -1).flatMap((item) => item.declarations as AnyNode[]);
      if (locals.some((local) => (local.id as AnyNode).type !== "Identifier" || !local.init || hasJsx(local.init as AnyNode))) return false;
      body = last.argument as AnyNode;
    }
    const nameOfParam = (param: AnyNode) => nameOf(param.type === "RestElement" ? (param.argument as AnyNode) : param.type === "AssignmentPattern" ? (param.left as AnyNode) : param);
    const defaults = params.map((param) => (param.type === "AssignmentPattern" ? (param.right as AnyNode) : null));
    this.macros.set(name, { params: params.map(nameOfParam), defaults, rest, locals, body });
    return true;
  }

  /* ── components of the snippet's own ── */

  /** A component of the snippet's own: a capitalized function (or arrow) at module level that returns markup. */
  private componentOf(statement: AnyNode): { name: string; fn: AnyNode } | null {
    if (statement.type === "FunctionDeclaration" && statement.id && /^[A-Z]/.test(nameOf(statement.id as AnyNode)) && hasJsx(statement)) return { name: nameOf(statement.id as AnyNode), fn: statement };
    const declarators = (statement.declarations as AnyNode[] | undefined) ?? [];
    const init = declarators[0]?.init as AnyNode | undefined;
    if (statement.type === "VariableDeclaration" && declarators.length === 1 && (declarators[0].id as AnyNode).type === "Identifier" && /^[A-Z]/.test(nameOf(declarators[0].id as AnyNode))
      && init && (init.type === "ArrowFunctionExpression" || init.type === "FunctionExpression") && hasJsx(init)) return { name: nameOf(declarators[0].id as AnyNode), fn: init };
    return null;
  }

  /**
   * The props of a component of the snippet's own, from its parameter's type: `children` is Vue's default slot and a
   * prop typed as markup (`ReactNode`) a slot of its name; the others stay props.
   */
  private propsOf(fn: AnyNode): { pattern: AnyNode | null; type: AnyNode | null; members: AnyNode[]; props: string[]; slots: Map<string, string>; scoped: Set<string>; renderPropTypes: string[]; attributes?: string } {
    const params = fn.params as AnyNode[];
    if (!params.length) return { pattern: null, type: null, members: [], props: [], slots: new Map(), scoped: new Set(), renderPropTypes: [] };
    const [param] = params;
    const type = (param.typeAnnotation as AnyNode | undefined)?.typeAnnotation as AnyNode | undefined;
    if (params.length > 1 || param.type !== "ObjectPattern" || !type) return fail("a component of the snippet's own takes its props as one typed object");
    // React's attributes of an element (`AnchorHTMLAttributes<HTMLAnchorElement>`, a router's link): Vue's type of the same
    // name. Its content (React's `children`, inside the rest) is the default slot.
    const domType = type.type === "TSTypeReference" && (type.typeName as AnyNode).type === "Identifier" ? this.reactTypes.get(nameOf(type.typeName as AnyNode)) : undefined;
    if (domType && /HTMLAttributes$/.test(domType)) return { pattern: param, type, members: [], props: [], slots: new Map([["children", "default"]]), scoped: new Set(), renderPropTypes: [], attributes: domType };
    let members: AnyNode[] | null = null;
    if (type.type === "TSTypeLiteral") members = type.members as AnyNode[];
    else if (type.type === "TSTypeReference" && (type.typeName as AnyNode).type === "Identifier" && !type.typeParameters) {
      const name = nameOf(type.typeName as AnyNode);
      for (const statement of (this.program?.body as AnyNode[] | undefined) ?? []) {
        if (statement.type === "TSTypeAliasDeclaration" && nameOf(statement.id as AnyNode) === name && (statement.typeAnnotation as AnyNode).type === "TSTypeLiteral") members = (statement.typeAnnotation as AnyNode).members as AnyNode[];
        if (statement.type === "TSInterfaceDeclaration" && nameOf(statement.id as AnyNode) === name && !statement.extends) members = (statement.body as AnyNode).body as AnyNode[];
      }
    }
    if (!members) return fail("a component of the snippet's own takes props of a type it does not spell out");
    const markupTypes = new Set(["ReactNode", "ReactElement"]);
    const isMarkup = (node: AnyNode): boolean => {
      if (node.type === "TSTypeReference") {
        const typeName = node.typeName as AnyNode;
        if (typeName.type === "Identifier" && markupTypes.has(this.reactTypes.get(nameOf(typeName)) ?? "")) return true;
        if (typeName.type === "TSQualifiedName" && ["ReactNode", "ReactElement", "Element"].includes(nameOf(typeName.right as AnyNode))) return true;
      }
      return Object.entries(node).some(([key, value]) => !META.has(key) && (Array.isArray(value) ? value : [value]).some((child) => child && typeof child === "object" && typeof (child as AnyNode).type === "string" && isMarkup(child as AnyNode)));
    };
    const props: string[] = [];
    const slots = new Map<string, string>();
    const scoped = new Set<string>();
    let renderPropTypes: string[] = [];
    // `"aria-label"?: string`: an attribute, handed on under its own name (a prop's name Vue would camelCase).
    const attributeKeys: string[] = [];
    for (const member of members) {
      const key = member.key as AnyNode | undefined;
      if (member.type === "TSPropertySignature" && key?.type === "StringLiteral" && /^(aria|data)-/.test(key.value as string)) { attributeKeys.push(key.value as string); continue; }
      if (member.type !== "TSPropertySignature" || !key || key.type !== "Identifier") return fail("a component of the snippet's own takes props of a type it does not spell out");
      const name = nameOf(key);
      const annotation = (member.typeAnnotation as AnyNode | undefined)?.typeAnnotation as AnyNode | undefined;
      // A RefObject handed in (`fieldRef`) stays React's `{ current }`: the component's markup fills it (refObjectProps).
      if (name === "children") slots.set(name, "default");
      else if (member.typeAnnotation && isMarkup(member.typeAnnotation as AnyNode)) slots.set(name, name);
      else props.push(name);
      // Children as a function (`(narrow: boolean) => ReactNode`, a render prop): a scoped slot, called with its arguments.
      if (name === "children" && annotation?.type === "TSFunctionType") {
        scoped.add("default");
        renderPropTypes = ((annotation.parameters ?? annotation.params) as AnyNode[]).map((arg) => {
          const argType = (arg.typeAnnotation as AnyNode | undefined)?.typeAnnotation as AnyNode | undefined;
          return argType ? this.typeCode(argType) : "unknown";
        });
      }
    }
    if (attributeKeys.length && props.length) return fail("a component of the snippet's own takes props and attributes by name");
    return { pattern: param, type, members, props, slots, scoped, renderPropTypes, ...(attributeKeys.length ? { attributes: "" } : {}) };
  }

  /** Known before any code is written: the markup draws them (`<PersonAvatar …/>`) and h() calls them. */
  private registerLocal(statement: AnyNode) {
    const found = this.componentOf(statement);
    if (!found) return;
    const { props, slots, scoped, renderPropTypes } = this.propsOf(found.fn);
    // React 19's `ref` prop, set on an element inside (`<Heading ref={ref}>`): Vue keeps `ref` for itself, so the
    // component takes it as `elementRef`, and a ref of the caller's reaches that element (or Zen component) through it.
    let refKind: "element" | "component" | undefined;
    const visit = (node: AnyNode, tag: string) => {
      if (node.type === "JSXElement") tag = nameOf((node.openingElement as AnyNode).name as AnyNode) ?? "";
      const value = node.type === "JSXAttribute" && nameOf(node.name as AnyNode) === "ref" ? ((node.value as AnyNode | null)?.expression as AnyNode | undefined) : undefined;
      if (value?.type === "Identifier" && nameOf(value) === "ref") refKind = /^[A-Z]/.test(tag) ? "component" : "element";
      childNodes(node).forEach(([, child]) => visit(child, tag));
    };
    if (props.includes("ref")) {
      visit(found.fn.body as AnyNode, "");
      if (!refKind) return fail(`${found.name} takes a ref it does not set on an element`);
    }
    this.locals.set(found.name, { props, slots, refKind, generic: Boolean(found.fn.typeParameters), scoped, renderPropTypes });
  }

  /**
   * A component of the snippet's own as a Vue component in the script, its markup as h() calls. Without state it is a
   * functional component (a function of its props, as React's is). With state (useState, useRef, useId…) it is
   * defineComponent: the hooks run once in setup, the rest of React's body runs on every render, reading the props.
   */
  private localComponent(statement: AnyNode): string {
    const { name, fn } = this.componentOf(statement) as { name: string; fn: AnyNode };
    const { pattern, type, members, props, slots, scoped, attributes } = this.propsOf(fn);
    // Props that are all attributes (a DOM type, `"aria-label"` keys): the component declares none, so Vue hands it every
    // attribute under its own name, and keeps them off its root (inheritAttrs) to put them where React's spread does.
    const takesAttributes = attributes !== undefined;
    const body = fn.body as AnyNode;
    const statements = body.type === "BlockStatement" ? (body.body as AnyNode[]) : [];
    const hookOf = (item: AnyNode) => {
      const [declarator] = item.type === "VariableDeclaration" ? (item.declarations as AnyNode[]) : [];
      const init = declarator?.init as AnyNode | undefined;
      return init?.type === "CallExpression" && (init.callee as AnyNode).type === "Identifier" && /^use[A-Z]/.test(nameOf(init.callee as AnyNode)) ? nameOf(init.callee as AnyNode) : null;
    };
    const hooks = statements.filter((item) => hookOf(item));
    const stateful = hooks.some((item) => !INJECTED_HOOKS.has(hookOf(item) as string)) || statements.some((item) => this.embeddedHooks(item).length);
    // The slots a body reads: `children` → `slots.default?.()`, a markup prop → its slot. A render prop is called with its
    // arguments: `children(narrow)` → `slots.default?.(narrow)`.
    const subst = new Map([...slots].map(([prop, slot]) => [prop, `slots${/^[A-Za-z_$][\w$]*$/.test(slot) ? `.${slot}` : `[${JSON.stringify(slot)}]`}?.${scoped.has(slot) ? "" : "()"}`]));
    for (const [prop, slot] of slots) {
      if (scoped.has(slot) && this.reads(body, (name) => name === prop) && !this.onlyCalled(body, prop)) return fail(`${name} reads its render prop ${prop} other than by calling it`);
    }
    const usesSlots = slots.size > 0;
    if (usesSlots) this.vueTypeImports.add("SetupContext");
    // The props' pattern and type without the slots (React's `ref` prop is Vue's `elementRef`, a VNodeRef).
    const takesRef = props.includes("ref");
    if (takesRef) {
      if (type?.type !== "TSTypeLiteral") return fail(`${name} takes a ref in a props type it does not spell out`);
      subst.set("ref", ELEMENT_REF);
      this.vueTypeImports.add("VNodeRef");
    }
    const patternText = pattern ? `{ ${(pattern.properties as AnyNode[]).filter((property) => property.type === "RestElement" || !slots.has(nameOf(property.key as AnyNode))).map((property) => (property.type === "ObjectProperty" && nameOf(property.key as AnyNode) === "ref" ? ELEMENT_REF : this.text(property))).join(", ")} }` : "";
    const keyOf = (member: AnyNode) => ((member.key as AnyNode).type === "StringLiteral" ? ((member.key as AnyNode).value as string) : nameOf(member.key as AnyNode));
    const kept = members.filter((member) => !slots.has(keyOf(member)));
    const memberText = (member: AnyNode) => (keyOf(member) === "ref" ? `${ELEMENT_REF}${member.optional ? "?" : ""}: VNodeRef` : this.rewrite(member, "script", NONE).replace(/[;,]$/, ""));
    if (attributes) this.vueTypeImports.add(attributes);
    const typeText = !type ? "" : attributes ? attributes : type.type === "TSTypeLiteral" || !slots.size ? (type.type === "TSTypeLiteral" ? `{ ${kept.map(memberText).join("; ")} }` : this.rewrite(type, "script", NONE)) : `Omit<${this.text(type)}, ${[...slots.keys()].map((slot) => JSON.stringify(slot)).join(" | ")}>`;
    const propList = `[${props.map((prop) => JSON.stringify(prop === "ref" ? ELEMENT_REF : prop)).join(", ")}]`;
    const comments = this.comments(statement);
    const propNames = new Set((pattern ? patternNames(pattern) : []).filter((prop) => !slots.has(prop)).map((prop) => (prop === "ref" ? ELEMENT_REF : prop)));
    const saved = this.scope;
    const savedHooks = [this.hookVars, this.hookLinesWritten] as const;
    this.scope = newScope();
    this.hookVars = new Map();
    this.hookLinesWritten = new Set();
    // A prop typed RefObject (`fieldRef`) is the caller's `{ current }`: `ref={fieldRef}` fills it, `.current` reads it.
    const refObjects = [...this.reactTypes].filter(([, react]) => react === "RefObject" || react === "MutableRefObject").map(([local]) => local);
    for (const member of members) {
      const typeText = member.typeAnnotation ? this.text(member.typeAnnotation as AnyNode) : "";
      if (refObjects.some((local) => new RegExp(`\\b${local}\\b`).test(typeText))) this.scope.refs.set(nameOf(member.key as AnyNode), "object");
    }
    // A generic component (`function FilterChip<T extends string>`) keeps its type parameters: a use infers them.
    const generic = fn.typeParameters ? this.rewrite(fn.typeParameters as AnyNode, "script", NONE) : "";
    try {
      if (!stateful) {
        // Vue hands a functional component its context without `expose`: typed as all of SetupContext, it could be drawn by
        // the template but not by h() (`h(Pair, null, () => …)` in a computed).
        const named = props.length > 0 || takesAttributes;
        const params = [named || usesSlots ? `${named ? patternText : "_props"}: ${named ? typeText : "object"}` : "", usesSlots ? '{ slots }: Pick<SetupContext, "slots">' : ""].filter(Boolean).join(", ");
        // React's children inside the rest (a DOM type): the element the rest is spread on draws the default slot.
        const rest = (pattern?.properties as AnyNode[] | undefined)?.find((property) => property.type === "RestElement");
        this.restChildren = attributes && rest ? nameOf(rest.argument as AnyNode) : null;
        let code: string;
        try {
          code = this.rewrite(body, "script", { subst }, false, propNames);
        } finally {
          this.restChildren = null;
        }
        const head = statement.type === "FunctionDeclaration" ? `function ${name}${generic}(${params}) ${code}` : `const ${name} = ${generic}(${params}) => ${code};`;
        return [comments, head, ...(props.length ? [`${name}.props = ${propList};`] : []), ...(takesAttributes ? [`${name}.inheritAttrs = false;`] : [])].filter(Boolean).join("\n");
      }
      if (takesAttributes) return fail(`${name} takes attributes and keeps state`);
      this.vueImports.add("defineComponent");
      this.collectBindings(statements, statements, false);
      // Setup runs once: the hooks, and the consts a hook starts from (`useState(unreadActivity.length)`). A hook reads its
      // first value, so the props it reads are `props.x` there. The rest of React's body runs on every render.
      const column = (statements[0]?.loc as { start: { column: number } } | undefined)?.start.column ?? 2;
      const reindent = (text: string, to: number) => text.split("\n").map((line, index) => (index ? line.replace(new RegExp(`^ {0,${column}}`), "") : line)).map((line, index) => (index || line ? " ".repeat(to) + line : line)).join("\n");
      const setup: string[] = [];
      const render: string[] = [];
      const declares = (item: AnyNode) => (item.type === "VariableDeclaration" ? (item.declarations as AnyNode[]).flatMap((declarator) => patternNames(declarator.id as AnyNode)) : []);
      const needed = new Set<string>();
      for (const item of [...statements].reverse()) {
        const names = declares(item);
        if (hookOf(item) || names.some((declared) => needed.has(declared))) {
          for (const other of statements) for (const declared of declares(other)) if (other !== item && this.reads(item, (read) => read === declared)) needed.add(declared);
        }
      }
      const initial: Context = { subst: new Map([...propNames].map((prop) => [prop, `props.${prop}`])) };
      for (const item of statements) {
        const once = hookOf(item) || declares(item).some((declared) => needed.has(declared));
        if (once) {
          if (!hookOf(item) && this.reads(item, (read) => this.reactive.has(read))) return fail(`${name} starts a hook from its state`);
          const text = hookOf(item)
            ? this.declaration(item.kind as string, (item.declarations as AnyNode[])[0], false, initial)
            : this.rewrite(item, "script", initial);
          setup.push(reindent(this.withComments(item, text), 2));
        } else {
          // A computed-ref hook it calls (`useAppShell()?.layout`) runs in setup; render reads the ref.
          const hookLines = this.hookLines(item);
          if (hookLines) setup.push(reindent(hookLines.trimEnd(), 2));
          render.push(reindent(this.withComments(item, this.rewrite(item, "script", { subst }, false, propNames)), 4));
        }
      }
      if (body.type !== "BlockStatement") render.push(`    return ${this.rewrite(body, "script", { subst }, false, propNames)};`);
      const head = props.length ? `(props: ${typeText}${usesSlots ? ", { slots }: SetupContext" : ""})` : usesSlots ? "(_props: object, { slots }: SetupContext)" : "()";
      const destructure = props.length ? [`    const ${patternText} = props;`] : [];
      return [
        comments,
        `const ${name} = defineComponent(${generic}${head} => {`,
        ...setup,
        "  return () => {",
        ...destructure,
        ...render,
        "  };",
        `}${props.length ? `, { props: ${propList} }` : ""});`,
      ].filter(Boolean).join("\n");
    } finally {
      this.scope = saved;
      [this.hookVars, this.hookLinesWritten] = savedHooks;
    }
  }

  /** The script's text of a JSX helper the template draws in place, once code reads it too: its JSX as h() calls. */
  private keepHelper(name: string) {
    if (this.helperScript.has(name)) return;
    this.helperScript.set(name, null);
    const { statement, component } = this.helperStatements.get(name) as { statement: AnyNode; component: boolean };
    const saved = this.scope;
    if (!component) this.scope = newScope();
    try {
      const text = component ? this.componentStatement(statement, true) : this.withComments(statement, this.rewrite(statement, "script", NONE));
      this.helperScript.set(name, text);
    } finally {
      this.scope = saved;
    }
  }

  /** The component's state, refs and derived values, known before any of its code is written. */
  private collectBindings(body: AnyNode[], roots: AnyNode[], derive = true) {
    const hook = (init: AnyNode | null | undefined) => (init?.type === "CallExpression" && (init.callee as AnyNode).type === "Identifier" ? nameOf(init.callee as AnyNode) : null);
    const declarators = body.filter((statement) => statement.type === "VariableDeclaration").flatMap((statement) => statement.declarations as AnyNode[]);
    for (const declarator of declarators) {
      const id = declarator.id as AnyNode;
      const kind = hook(declarator.init as AnyNode | null);
      if (kind === "useState") {
        if (id.type !== "ArrayPattern") fail("useState is not destructured as [value, setValue]");
        const [value, setter] = id.elements as AnyNode[];
        if (value?.type !== "Identifier") fail("useState's value is not a name");
        this.reactive.add(nameOf(value));
        if (setter?.type === "Identifier") this.setters.set(nameOf(setter), nameOf(value));
      } else if (kind === "useRef" && id.type === "Identifier") {
        this.refs.set(nameOf(id), "value");
        const typeNode = ((declarator.init as AnyNode).typeParameters ?? (declarator.init as AnyNode).typeArguments) as AnyNode | undefined;
        if (typeNode) this.refTypes.set(nameOf(id), this.source.slice((typeNode.start as number) + 1, (typeNode.end as number) - 1));
      }
    }
    // A ref given to an element (`ref={x}`) is a template ref; on a Zen component it reaches the root through $el. (In a
    // list it is set by a function ref, refAttribute.)
    const visit = (node: AnyNode, tag: string) => {
      if (node.type === "JSXElement") tag = nameOf((node.openingElement as AnyNode).name as AnyNode) ?? "";
      if (node.type === "JSXAttribute" && nameOf(node.name as AnyNode) === "ref") {
        const expression = (node.value as AnyNode | null)?.expression as AnyNode | undefined;
        // `ref={x}`, or `ref={test ? x : undefined}` for the one row of a list that holds it.
        const conditional = expression?.type === "ConditionalExpression" && isEmpty(expression.alternate as AnyNode) ? (expression.consequent as AnyNode) : null;
        const target = conditional ?? expression;
        // A callback ref stays a function; a ref kept in data (`ref={check.action.ref}`) is a `{ current }` the markup fills.
        if (expression && (isFunction(expression) || expression.type === "MemberExpression")) return;
        if (target?.type !== "Identifier" || !this.refs.has(nameOf(target))) fail("a ref is not one of the component's useRef values");
        // On a component of the snippet's own, the ref reaches what that component sets it on. A `{ current }` handed in
        // stays one.
        if (this.refs.get(nameOf(target as AnyNode)) !== "object") this.refs.set(nameOf(target as AnyNode), this.locals.get(tag)?.refKind ?? (/^[A-Z]/.test(tag) ? "component" : "element"));
      }
      childNodes(node).forEach(([, child]) => visit(child, tag));
    };
    for (const root of roots) visit(root, "");
    // A JSX helper of the component's own (`const title = (text) => <Heading ref={titleRef} …/>`) is drawn in the markup too.
    for (const declarator of declarators) if (declarator.init && hasJsx(declarator.init as AnyNode)) visit(declarator.init as AnyNode, "");
    // A ref handed on (kept in data, passed to a function from the markup, or to a component of the snippet's own): the
    // template would hand on its element, not the ref. It stays React's `{ current }` object, which a function ref fills.
    const scan = (node: AnyNode, parent: AnyNode | null, key: string, tag: string, attribute: string, handedOn: boolean) => {
      if (node.type === "JSXElement") tag = nameOf((node.openingElement as AnyNode).name as AnyNode) ?? "";
      if (node.type === "JSXAttribute") attribute = nameOf(node.name as AnyNode);
      // Handed on: an argument (`go("cart", totalRef)`, `focusNext(done ? titleRef : renewRef)`), data, or a prop of the
      // snippet's own component.
      const through = (parent?.type === "ConditionalExpression" && key !== "test") || (parent?.type === "LogicalExpression" && key === "right");
      // A parameter's default (`focus: Focusable = titleRef`) and a const's value (`const from = terms ? termsRef : privacyRef`)
      // are handed on too: the code reads them as `{ current }`.
      const here = (parent?.type === "CallExpression" && key === "arguments") || (parent?.type === "ObjectProperty" && key === "value") || parent?.type === "ArrayExpression"
        || (parent?.type === "JSXExpressionContainer" && attribute !== "ref" && this.locals.has(tag)) || (parent?.type === "AssignmentPattern" && key === "right")
        || (parent?.type === "VariableDeclarator" && key === "init");
      const handed = here || (through && handedOn);
      if (node.type === "Identifier" && handed && isReference(parent, key) && ["element", "component"].includes(this.refs.get(nameOf(node)) ?? "")) this.refs.set(nameOf(node), "object");
      childNodes(node).forEach(([childKey, child]) => scan(child, node, childKey, tag, attribute, handed));
    };
    for (const node of [...body, ...roots]) scan(node, null, "", "", "", false);
    // A Zen hook whose Vue composable gives a computed ref: its binding is read through `.value`; one called inside an
    // expression (`useAppShell()?.layout === "desktop"`) runs once in setup, and the value it feeds is derived from it.
    for (const declarator of declarators) {
      const init = declarator.init as AnyNode | null;
      if (!init) continue;
      if (REF_HOOKS[hook(init) ?? ""] && (declarator.id as AnyNode).type === "Identifier") { this.reactive.add(nameOf(declarator.id as AnyNode)); continue; }
      const embedded = this.embeddedHooks(init);
      for (const name of embedded) if (!this.hookVars.has(name)) this.hookVars.set(name, this.freshName(REF_HOOKS[name]));
      if (embedded.length && derive) patternNames(declarator.id as AnyNode).forEach((name) => this.reactive.add(name));
    }
    // A const holding a condition (`const running = percent !== null`), which a test may read for it.
    for (const declarator of declarators) {
      const init = declarator.init as AnyNode | null;
      if ((declarator.id as AnyNode).type === "Identifier" && init && ["BinaryExpression", "LogicalExpression", "UnaryExpression"].includes(init.type)) this.conditions.set(nameOf(declarator.id as AnyNode), init);
    }
    if (!derive) return;
    // Derived values: a const computed from state or from another derived value (each name of a destructured one).
    for (const declarator of declarators) {
      const init = declarator.init as AnyNode | null;
      const id = declarator.id as AnyNode;
      if (!init || /^use[A-Z]/.test(hook(init) ?? "") || isFunction(init) || !["Identifier", "ObjectPattern", "ArrayPattern"].includes(id.type)) continue;
      if (this.reads(init, (name) => this.reactive.has(name))) patternNames(id).forEach((name) => this.reactive.add(name));
    }
    // A value an if / else chain sets reads what its conditions and branches read.
    for (const statement of body) {
      for (const chain of ((statement.type as string) === "LetChains" ? (statement.chains as AnyNode[]) : [])) {
        const parts = chain.parts as Array<{ test: AnyNode | null; locals: AnyNode[]; value?: { node: AnyNode } }>;
        const nodes = parts.flatMap((part) => [part.test, part.value?.node, ...part.locals.map((local) => local.init as AnyNode)]).filter(Boolean) as AnyNode[];
        if (nodes.some((node) => this.reads(node, (name) => this.reactive.has(name)))) this.reactive.add(chain.name as string);
      }
    }
  }

  /** True when `node` reads a binding `test` accepts (outside functions that declare the same name). */
  private reads(node: AnyNode, test: (name: string) => boolean, shadow = new Set<string>(), parent: AnyNode | null = null, key = ""): boolean {
    if (node.type === "Identifier") return isReference(parent, key) && !shadow.has(nameOf(node)) && test(nameOf(node));
    const scope = isFunction(node) ? new Set([...shadow, ...functionScope(node)]) : shadow;
    return childNodes(node).some(([childKey, child]) => this.reads(child, test, scope, node, childKey));
  }

  /** A statement of the component's body, moved out to the top of <script setup> (one indentation level less). */
  private componentStatement(statement: AnyNode, asScript = false): string {
    const column = (statement.loc as { start: { column: number } } | undefined)?.start.column ?? 0;
    const dedent = (text: string) => text.split("\n").map((line, index) => (index ? line.replace(new RegExp(`^ {0,${column}}`), "") : line)).join("\n");
    if (statement.type === "FunctionDeclaration") return dedent(this.withComments(statement, this.rewrite(statement, "script", NONE)));
    if ((statement.type as string) === "LetChains") return (statement.chains as AnyNode[]).map((chain) => this.letChain(chain)).join("\n");
    if (statement.type !== "VariableDeclaration") return fail(`the component runs a ${statement.type.replace(/Statement$/, "").toLowerCase()} statement while it renders`);
    for (const declarator of statement.declarations as AnyNode[]) this.declarations.set(declarator, statement);
    const out = (statement.declarations as AnyNode[]).map((declarator) => this.declaration(statement.kind as string, declarator, asScript)).filter(Boolean);
    // A JSX helper is drawn where it is used: nothing (not even its comment) stays in the script, unless code reads it.
    if (!out.length) return "";
    if (out.length === 1 && out[0].startsWith("\u0000")) return out[0];
    return dedent(this.withComments(statement, out.join("\n")));
  }

  /**
   * A branch's const as the expression its reads stand for. Its type stays with it (`const rows: ProjectTask[] = …` →
   * `(… as ProjectTask[])`): without it TypeScript would type the expression alone, a narrower union.
   */
  private localValue(local: AnyNode, mode: Mode, context: Context, quote: boolean, shadow: Set<string>): string {
    const code = this.rewrite(local.init as AnyNode, mode, context, quote, shadow);
    const annotation = ((local.id as AnyNode).typeAnnotation as AnyNode | undefined)?.typeAnnotation as AnyNode | undefined;
    return annotation ? `(${code} as ${this.typeCode(annotation)})` : grouped(code);
  }

  /** A value an if / else chain sets (`title = "Inbox"` in one branch, `project.name` in another): one conditional. */
  private letChain(chain: AnyNode): string {
    const parts = chain.parts as Array<{ test: AnyNode | null; locals: AnyNode[]; value?: { node: AnyNode; member?: string } }>;
    // Each branch knows what its test proves (and what the tests before it ruled out): a callback in its value
    // (`onClick: () => open(doc.id)`) says `!` where TypeScript forgot it.
    const contexts: Context[] = [];
    let before = NONE;
    for (const part of parts) {
      contexts.push(part.test ? guarded(before, this.provenPaths(part.test, true)) : before);
      if (part.test) before = guarded(before, this.provenPaths(part.test, false));
    }
    let text = "undefined";
    for (const [index, part] of [...parts.entries()].reverse()) {
      const subst = new Map<string, string>();
      for (const local of part.locals) subst.set(nameOf(local.id as AnyNode), this.localValue(local, "script", { ...contexts[index], subst }, false, new Set()));
      const simple = (node: AnyNode) => ["Identifier", "StringLiteral", "NumericLiteral", "TemplateLiteral", "MemberExpression", "CallExpression", "OptionalMemberExpression", "OptionalCallExpression"].includes(node.type);
      const code = part.value ? this.rewrite(part.value.node, "script", { ...contexts[index], subst }) : "";
      const value = part.value ? `${simple(part.value.node) ? code : `(${code})`}${part.value.member ? `.${part.value.member}` : ""}` : "undefined";
      text = part.test ? `${this.rewrite(part.test, "script", NONE)} ? ${value} : ${text}` : value;
    }
    const name = chain.name as string;
    if (!this.reactive.has(name)) return `const ${name} = ${text};`;
    this.vueImports.add("computed");
    return `const ${name} = computed(() => ${text});`;
  }

  private declaration(kind: string, declarator: AnyNode, asScript = false, start: Context = NONE): string {
    // A computed-ref hook this value calls runs first, once (`const appShell = useAppShell();`).
    const hooks = declarator.init ? this.hookLines(declarator.init as AnyNode) : "";
    const text = this.declarationText(kind, declarator, asScript, start);
    return hooks && text ? `${hooks}${text}` : text;
  }

  private declarationText(kind: string, declarator: AnyNode, asScript: boolean, start: Context): string {
    const init = declarator.init as AnyNode | null;
    const id = declarator.id as AnyNode;
    const callee = init?.type === "CallExpression" && (init.callee as AnyNode).type === "Identifier" ? nameOf(init.callee as AnyNode) : null;
    const typeNode = (init?.typeParameters ?? init?.typeArguments) as AnyNode | undefined;
    const typeArg = typeNode ? this.rewrite(typeNode, "script", NONE).slice(1, -1) : "";
    const [first] = (init?.arguments as AnyNode[] | undefined) ?? [];
    if (callee === "useState") {
      this.vueImports.add("ref");
      let value = first ? this.rewrite(first, "script", start) : "";
      // A lazy initializer runs once, as ref's argument does; one given by name (`useState(firstFreeMonth)`) is called.
      if (first?.type === "ArrowFunctionExpression" && !(first.params as AnyNode[]).length) {
        const body = first.body as AnyNode;
        value = body.type === "BlockStatement" ? `(${value})()` : this.rewrite(body, "script", start);
      } else if (first?.type === "Identifier" && this.isFunctionName(nameOf(first))) {
        value = `${value}()`;
      }
      return `const ${nameOf((id.elements as AnyNode[])[0])} = ref${typeArg ? `<${typeArg}>` : ""}(${value});`;
    }
    if (callee === "useId") {
      this.vueImports.add("useId");
      return `const ${this.text(id)} = useId();`;
    }
    if (callee === "useRef") {
      const name = nameOf(id);
      const ref = this.refs.get(name);
      if (ref === "component") {
        this.vueImports.add("ref");
        this.vueTypeImports.add("ComponentPublicInstance");
        return `const ${name} = ref<ComponentPublicInstance | null>(null);`;
      }
      if (ref === "element") {
        this.vueImports.add("ref");
        return `const ${name} = ref<${typeArg || "HTMLElement"} | null>(null);`;
      }
      // Handed on: React's own shape, which the markup fills through a function ref.
      if (ref === "object") return `const ${name}: { current: ${typeArg || "HTMLElement"} | null } = { current: null };`;
      const value = first ? this.rewrite(first, "script", start) : "undefined";
      return typeArg ? `const ${name}: { current: ${typeArg}${first?.type === "NullLiteral" && !/\bnull\b/.test(typeArg) ? " | null" : ""} } = { current: ${value} };` : `const ${name} = { current: ${value} };`;
    }
    // A Zen hook (useToast, useFormState) is a Vue composable of the same name, arguments and result.
    if (callee && this.library.has(callee) && /^use[A-Z]/.test(callee)) {
      if (GETTER_HOOKS.has(callee) && init?.type === "CallExpression") {
        const args = (init.arguments as AnyNode[]).map((arg) => {
          const code = this.rewrite(arg, "script", start);
          return `() => ${arg.type === "ObjectExpression" ? `(${code})` : code}`;
        });
        return `${kind} ${this.text(id)} = ${callee}(${args.join(", ")});`;
      }
      return `${kind} ${this.text(id)} = ${this.rewrite(init as AnyNode, "script", start)};`;
    }
    if (callee && /^use[A-Z]/.test(callee)) return fail(`${callee} has no Vue translation yet`);
    // Markup made once before the screens split (`const summary = <OrderSummary …/>` shown on two screens) is a value
    // as in React: drawn in a screen, TypeScript would read it under that screen's narrowing.
    const beforeScreens = this.screensSplit && this.sharedDeclarators.has(declarator) && init?.type !== "ArrowFunctionExpression";
    if (init && hasJsx(init) && !asScript && !beforeScreens && kind === "const" && id.type === "Identifier" && drawsMarkup(init) && this.macro(nameOf(id), init)) {
      // A const holding JSX, or a helper returning it (`const panel = (id, content) => <TabPanel …/>`), is drawn where it
      // is used, as a module helper is: the template reads the state its markup reads. Code that reads it gets it as h().
      this.helperStatements.set(nameOf(id), { statement: this.declarations.get(declarator) as AnyNode, component: true });
      return `\u0000helper:${nameOf(id)}\u0000`;
    }
    // Any other value holding JSX (columns with cells, items with icons) keeps it as h() calls.
    this.noteVnode(id, init);
    // `const { subtotal, paid } = totalsOf(order)` from state: one computed per name, each reading its part.
    if (init && (id.type === "ObjectPattern" || id.type === "ArrayPattern") && patternNames(id).some((name) => this.reactive.has(name))) {
      this.vueImports.add("computed");
      const raw = this.rewrite(init, "script", NONE);
      const value = ["CallExpression", "MemberExpression", "Identifier"].includes(init.type) ? raw : grouped(raw);
      const parts = id.type === "ObjectPattern"
        ? (id.properties as AnyNode[]).map((property) => {
          const key = property.key as AnyNode;
          if (property.type !== "ObjectProperty" || property.computed || key.type !== "Identifier" || (property.value as AnyNode).type !== "Identifier") return fail("a destructured value from state takes a default or a pattern");
          return `const ${nameOf(property.value as AnyNode)} = computed(() => ${value}.${nameOf(key)});`;
        })
        : (id.elements as AnyNode[]).map((item, index) => {
          if (item && item.type !== "Identifier") return fail("a destructured value from state takes a default or a pattern");
          return item ? `const ${nameOf(item)} = computed(() => ${value}[${index}]);` : "";
        }).filter(Boolean);
      return parts.join("\n");
    }
    if (init && id.type === "Identifier" && this.reactive.has(nameOf(id)) && !this.setters.has(nameOf(id))) {
      this.vueImports.add("computed");
      const annotation = id.typeAnnotation ? this.rewrite((id.typeAnnotation as AnyNode).typeAnnotation as AnyNode, "script", NONE) : "";
      // Built in steps (`const rows = …; rows.push(total);`): the computed runs the same steps.
      const steps = this.mutations.get(declarator);
      if (steps) {
        const own = new Set([nameOf(id)]);
        const lines = [`const ${nameOf(id)}${annotation ? `: ${annotation}` : ""} = ${this.rewrite(init, "script", NONE, false, own)};`, ...steps.map((step) => this.withComments(step, this.rewrite(step, "script", NONE, false, own))), `return ${nameOf(id)};`];
        // Indented from the statement's column, which the component's dedent takes away again.
        const column = ((this.declarations.get(declarator)?.loc as { start: { column: number } } | undefined)?.start.column) ?? 0;
        return `const ${nameOf(id)} = computed(() => {\n${lines.map((line) => `${" ".repeat(column + 2)}${line}`).join("\n")}\n${" ".repeat(column)}});`;
      }
      // An arrow's body that starts with an object literal is read as a block: it goes in parentheses, a lookup in one
      // (`{ home: "Home", … }[route.section]`) too.
      const value = this.rewrite(init, "script", NONE);
      return `const ${nameOf(id)} = computed${annotation ? `<${annotation}>` : ""}(() => ${value.startsWith("{") ? `(${value})` : value});`;
    }
    const annotation = id.type === "Identifier" && id.typeAnnotation ? `: ${this.rewrite((id.typeAnnotation as AnyNode).typeAnnotation as AnyNode, "script", NONE)}` : "";
    const steps = (this.mutations.get(declarator) ?? []).map((step) => `\n${this.withComments(step, this.rewrite(step, "script", NONE))}`).join("");
    return `${kind} ${id.type === "Identifier" ? `${nameOf(id)}${annotation}` : this.text(id)}${init ? ` = ${this.rewrite(init, "script", NONE)}` : ""};${steps}`;
  }

  private text(node: AnyNode) {
    return this.source.slice(node.start as number, node.end as number);
  }

  /* ── code: script (`x.value`) or template (refs unwrapped, strings single-quoted) ── */

  /** The source of `node` with state reads, setter calls and ref reads rewritten for `mode`. */
  private rewrite(node: AnyNode, mode: Mode, context: Context, quote = false, shadow: Set<string> = new Set()): string {
    const edits: Edit[] = [];
    this.collect(node, null, "", mode, context, shadow, edits, quote);
    // The template writes an expression on one line: a comment inside it would hide the code after it. (A comment inside
    // a span already rewritten went with it.)
    if (mode === "template") {
      const inside = (start: number, end: number) => edits.some((edit) => start >= edit.start && end <= edit.end);
      for (const comment of this.allComments) {
        const [start, end] = [comment.start as number, comment.end as number];
        if (start >= (node.start as number) && end <= (node.end as number) && !inside(start, end)) edits.push({ start, end, text: "" });
      }
    }
    const code = [...edits];
    this.typeEdits(node, edits, code);
    const start = node.start as number;
    let text = this.text(node);
    for (const edit of edits.sort((a, b) => b.start - a.start)) text = text.slice(0, edit.start - start) + edit.text + text.slice(edit.end - start);
    return text;
  }

  /** A type's text with React's types as Vue's (typeEdits). */
  private typeCode(node: AnyNode): string {
    const edits: Edit[] = [];
    this.typeEdits(node, edits, []);
    const start = node.start as number;
    let text = this.text(node);
    for (const edit of edits.sort((a, b) => b.start - a.start)) text = text.slice(0, edit.start - start) + edit.text + text.slice(edit.end - start);
    return text;
  }

  /**
   * React's types in annotations: an event type becomes the DOM's (`MouseEvent<HTMLAnchorElement>` → `MouseEvent`), a
   * RefObject Vue's Ref, CSSProperties and ReactNode Vue's own (VUE_TYPES); a Zen type Vue names otherwise takes its name.
   */
  private typeEdits(node: AnyNode, edits: Edit[], code: Edit[]) {
    const typeName = node.type === "TSTypeReference" ? (node.typeName as AnyNode) : null;
    if (typeName?.type === "Identifier" && this.reactTypes.has(nameOf(typeName))) {
      const [start, end] = [node.start as number, node.end as number];
      if (code.some((edit) => start >= edit.start && end <= edit.end)) return;
      const react = this.reactTypes.get(nameOf(typeName)) as string;
      const vue = VUE_TYPES[react];
      // A RefObject the snippet's own code hands around stays React's shape (`{ current: T }`); one the page gives the
      // component (`scrollRef`, for a Zen component's prop) is Vue's Ref.
      const args = (node.typeParameters ?? node.typeArguments) as AnyNode | undefined;
      if ((react === "RefObject" || react === "MutableRefObject") && !this.typingProps) {
        const [arg] = (args?.params as AnyNode[] | undefined) ?? [];
        edits.push({ start, end, text: `{ current: ${arg ? this.typeCode(arg) : "unknown"} }` });
        return;
      }
      // React's Ref (`titleRef: Ref<HTMLSpanElement>`, a helper's parameter): the `{ current }` the component's refs are
      // handed on as (a callback ref is a function there).
      if (react === "Ref" && !this.typingProps) {
        const [arg] = (args?.params as AnyNode[] | undefined) ?? [];
        edits.push({ start, end, text: `{ current: ${arg ? this.typeCode(arg) : "unknown"} | null }` });
        return;
      }
      if (vue) {
        this.vueTypeImports.add(vue);
        edits.push(react === "ReactNode" ?{ start, end, text: `(${DATA_NODE})` } : { start: typeName.start as number, end: typeName.end as number, text: vue });
        if (args) this.typeEdits(args, edits, code);
        return;
      }
      if (!DOM_EVENT_TYPES[react]) fail(`React's ${react} type has no Vue translation here`);
      edits.push({ start, end, text: DOM_EVENT_TYPES[react] });
      return;
    }
    if (typeName?.type === "Identifier" && this.typeRenames.has(nameOf(typeName))) {
      edits.push({ start: typeName.start as number, end: typeName.end as number, text: this.typeRenames.get(nameOf(typeName)) as string });
    }
    for (const [key, value] of Object.entries(node)) {
      if (META.has(key)) continue;
      for (const child of Array.isArray(value) ? value : [value]) if (child && typeof child === "object" && typeof (child as AnyNode).type === "string") this.typeEdits(child as AnyNode, edits, code);
    }
  }

  private collect(node: AnyNode, parent: AnyNode | null, key: string, mode: Mode, context: Context, shadow: Set<string>, edits: Edit[], quote: boolean): void {
    const replace = (text: string) => { edits.push({ start: node.start as number, end: node.end as number, text }); };
    // Types are not code (typeEdits rewrites React's types); only TypeScript's expressions hold code.
    if (node.type.startsWith("TS") && !TS_EXPRESSIONS.has(node.type)) return;
    // JSX kept as a value (data, a handler's argument, a helper the script keeps) is a vnode: h() calls.
    if (isJsx(node)) return replace(this.hJsx(node, mode, context, shadow, quote));
    if (node.type === "StringLiteral" && quote) return replace(singleQuoted(node.value as string));
    // A path a condition outside this function proved set (`editing.value` in a callback after `if (!editing) return`):
    // `!` says so to TypeScript, which forgot it. A plain const keeps its narrowing; the script's refs and the
    // template's names are property reads, which do not.
    if (context.crossed?.size && (node.type === "Identifier" || node.type === "MemberExpression" || node.type === "OptionalMemberExpression") && isReference(parent, key)
      && !((parent?.type === "AssignmentExpression" && key === "left") || parent?.type === "UpdateExpression" || (parent?.type === "UnaryExpression" && parent.operator === "delete") || (parent?.type === "ObjectProperty" && parent.shorthand))) {
      const path = pathOf(node);
      const root = path?.split(".")[0] ?? "";
      const worth = mode === "template" || node.type !== "Identifier" || this.reactive.has(root);
      if (path && context.crossed.has(path) && worth && !context.subst.has(root) && !this.setters.has(root) && !this.refs.has(root)) {
        return replace(`${this.rewrite(node, mode, { ...context, crossed: undefined }, quote, shadow)}!`);
      }
    }
    if (node.type === "Identifier") {
      const name = nameOf(node);
      if (!isReference(parent, key) || shadow.has(name)) return;
      if (!context.subst.has(name) && context.nodes?.has(name)) return fail(`a JSX helper reads its markup parameter ${name} as a value`);
      // A JSX helper the template draws in place, read by code: the script keeps it too, as h() calls.
      if (!context.subst.has(name) && this.helperStatements.has(name)) this.keepHelper(name);
      // A template ref kept in data (`[{ ref: downloadRef }]`): its `.current` is read where the emitter cannot see whose.
      const kept = (parent?.type === "ObjectProperty" && key === "value") || parent?.type === "ArrayExpression";
      if (kept && !context.subst.has(name) && ["element", "component"].includes(this.refs.get(name) ?? "")) return fail("a ref is kept in data");
      // useId inside an expression (`client-${useId()}`): Vue's has the same name and runs in setup too. In the markup it
      // would run on every render, a new id each time.
      if (name === "useId" && key === "callee" && parent?.type === "CallExpression") {
        if (mode === "template") return fail("the markup calls useId: Vue's would make a new id on every render");
        this.vueImports.add("useId");
      }
      const shorthand = parent?.type === "ObjectProperty" && Boolean(parent.shorthand);
      let value: string | null = null;
      // A name read as its expression (a list item's const): TypeScript narrows a name, not a repeated expression, so
      // one a condition proved set says `!`.
      if (context.subst.has(name)) {
        const text = context.subst.get(name) as string;
        value = `${text}${!/^[\w$]+$/.test(text) && (context.pending?.has(name) || context.crossed?.has(name)) ? "!" : ""}`;
      }
      else if (this.setters.has(name)) {
        // A setter handed on (`onValueChange={setQuery}`): a function that sets the value.
        const state = this.setters.get(name) as string;
        if (parent?.type === "ObjectProperty" && Boolean(parent.shorthand)) return fail(`${name} is handed on inside an object`);
        return replace(mode === "script" ? `(value: typeof ${state}.value) => { ${state}.value = value; }` : `(value) => (${state} = value)`);
      }
      else if (this.reactive.has(name) && mode === "script") value = `${name}.value${this.scope.narrowed.has(name) ? "!" : ""}`;
      // A Vue template reaches JavaScript's own names only from a short list: setTimeout waits for the render as
      // $nextTick does; other browser names cannot be read there.
      else if (mode === "template" && !this.declaredNames.has(name) && TEMPLATE_UNREACHABLE.has(name)) {
        if (name === "setTimeout" && key === "callee" && (parent?.arguments as AnyNode[]).length === 1) value = "$nextTick";
        else return fail(`the markup reads ${name}, which a Vue template cannot reach`);
      }
      if (value !== null) {
        if (!shorthand) return replace(value);
        edits.push({ start: parent?.start as number, end: parent?.end as number, text: `${name}: ${value}` });
      }
      return;
    }
    // `ref.current` of a template ref: its element (a Zen component's root through $el).
    if ((node.type === "MemberExpression" || node.type === "OptionalMemberExpression") && (node.object as AnyNode).type === "Identifier" && !node.computed && nameOf(node.property as AnyNode) === "current") {
      const name = nameOf(node.object as AnyNode);
      const ref = this.refs.get(name);
      if ((ref === "element" || ref === "component") && !shadow.has(name) && !context.subst.has(name)) {
        // The template reads a template ref unwrapped.
        if (mode === "template") return replace(ref === "component" ? `${name}?.$el` : name);
        return replace(ref === "component" ? `${name}.value?.$el` : `${name}.value`);
      }
      // A RefObject handed in (`focus: RefObject<HTMLElement | null>`) is a Vue Ref: `.current` → `.value`.
      if (this.refParams.has(name) && !ref && !context.subst.has(name)) {
        edits.push({ start: (node.property as AnyNode).start as number, end: (node.property as AnyNode).end as number, text: "value" });
        return;
      }
    }
    // `(next ? cancelRef : editRef).current`: each template ref read as its element (a `{ current }` beside one, as itself).
    if ((node.type === "MemberExpression" || node.type === "OptionalMemberExpression") && !node.computed && nameOf(node.property as AnyNode) === "current") {
      let object = node.object as AnyNode;
      while (object.type === "ParenthesizedExpression" || object.type === "TSNonNullExpression") object = object.expression as AnyNode;
      const branches = object.type === "ConditionalExpression" ? [object.consequent as AnyNode, object.alternate as AnyNode] : [];
      const refOf = (branch: AnyNode) => (branch.type === "Identifier" && !shadow.has(nameOf(branch)) ? this.refs.get(nameOf(branch)) : undefined);
      const read = (branch: AnyNode) => {
        const ref = refOf(branch);
        if (ref === "element") return mode === "script" ? `${nameOf(branch)}.value` : nameOf(branch);
        if (ref === "component") return mode === "script" ? `${nameOf(branch)}.value?.$el` : `${nameOf(branch)}?.$el`;
        if (ref === "object" || ref === "value") return `${nameOf(branch)}.current`;
        return null;
      };
      if (branches.length && branches.every((branch) => read(branch) !== null) && branches.some((branch) => ["element", "component"].includes(refOf(branch) ?? ""))) {
        return replace(`(${this.rewrite(object.test as AnyNode, mode, context, quote, shadow)} ? ${read(branches[0])} : ${read(branches[1])})`);
      }
    }
    // `useAppShell()?.layout` inside an expression: the composable runs once in setup (`const appShell = useAppShell();`),
    // its computed ref is read here.
    if (node.type === "CallExpression" && (node.callee as AnyNode).type === "Identifier" && REF_HOOKS[nameOf(node.callee as AnyNode)] && this.hookVars.has(nameOf(node.callee as AnyNode)) && !shadow.has(nameOf(node.callee as AnyNode))) {
      const variable = this.hookVars.get(nameOf(node.callee as AnyNode)) as string;
      return replace(mode === "script" ? `${variable}.value` : variable);
    }
    // setX(next) → x = next (script: x.value = next); an updater `(previous) => …` reads the current value.
    if (node.type === "CallExpression" && (node.callee as AnyNode).type === "Identifier" && this.setters.has(nameOf(node.callee as AnyNode)) && !shadow.has(nameOf(node.callee as AnyNode))) {
      const state = this.setters.get(nameOf(node.callee as AnyNode)) as string;
      const target = mode === "script" ? `${state}.value` : state;
      const [arg] = node.arguments as AnyNode[];
      if (!arg) return fail(`${nameOf(node.callee as AnyNode)} is called without a value`);
      const params = (arg.params as AnyNode[] | undefined) ?? [];
      let value: string;
      if ((arg.type === "ArrowFunctionExpression" || arg.type === "FunctionExpression") && params.length <= 1 && (params[0]?.type ?? "Identifier") === "Identifier") {
        const body = arg.body as AnyNode;
        const subst = new Map(context.subst);
        if (params[0]) subst.set(nameOf(params[0]), target);
        // The updater's parameter hides a name of the code around it (`setList((items) => …)` beside a const `items`).
        const own = new Set([...shadow].filter((name) => !params[0] || name !== nameOf(params[0])));
        value = body.type === "BlockStatement" ? `(${this.rewrite(arg, mode, context, quote, shadow)})(${target})` : this.rewrite(body, mode, { ...context, subst }, quote, own);
      } else {
        value = this.rewrite(arg, mode, context, quote, shadow);
      }
      // The whole body of an arrow (`() => setOpen(false)`): a statement, so the arrow still returns nothing.
      if (parent?.type === "ArrowFunctionExpression" && key === "body") return replace(`{ ${target} = ${value}; }`);
      // Inside an expression (`thread && setThreads(…)`), an assignment needs parentheses.
      const statement = !parent || parent.type === "ExpressionStatement" || parent.type === "SequenceExpression";
      return replace(statement ? `${target} = ${value}` : `(${target} = ${value})`);
    }
    // What a condition proves holds in the branch it guards (TypeScript's narrowing, which a function inside forgets).
    const visit = (child: AnyNode, childKey: string, own: Context) => this.collect(child, node, childKey, mode, own, shadow, edits, quote);
    if (node.type === "ConditionalExpression" || node.type === "IfStatement") {
      visit(node.test as AnyNode, "test", context);
      visit(node.consequent as AnyNode, "consequent", guarded(context, this.provenPaths(node.test as AnyNode, true)));
      if (node.alternate) visit(node.alternate as AnyNode, "alternate", guarded(context, this.provenPaths(node.test as AnyNode, false)));
      return;
    }
    if (node.type === "LogicalExpression" && (node.operator === "&&" || node.operator === "||")) {
      visit(node.left as AnyNode, "left", context);
      visit(node.right as AnyNode, "right", guarded(context, this.provenPaths(node.left as AnyNode, node.operator === "&&")));
      return;
    }
    if (node.type === "BlockStatement") {
      // `if (!editing) return;` proves `editing` set for the statements after it.
      let own = context;
      for (const statement of node.body as AnyNode[]) {
        visit(statement, "body", own);
        if (statement.type === "IfStatement" && !statement.alternate && exits(statement.consequent as AnyNode)) own = guarded(own, this.provenPaths(statement.test as AnyNode, false));
      }
      return;
    }
    let scope = shadow;
    let inner = context;
    if (isFunction(node)) {
      const own = functionScope(node);
      scope = new Set([...shadow, ...own]);
      // A substitution never reaches into a function that declares the same name, nor a proven path whose name it redeclares.
      inner = enterFunction(context);
      if ([...context.subst.keys()].some((name) => own.has(name))) inner.subst = new Map([...context.subst].filter(([name]) => !own.has(name)));
      if (inner.crossed) inner.crossed = new Set([...inner.crossed].filter((path) => !own.has(path.split(".")[0])));
      // React's handler reads the state of its render; Vue's ref holds the new value once set. A function that sets a
      // state and reads it after reads a copy taken first (`const previousUnread = unread.value;`).
      const body = node.body as AnyNode;
      if (body.type === "BlockStatement") {
        const copies = this.snapshots(node).filter((state) => !own.has(state) && !shadow.has(state));
        if (copies.length) {
          inner.subst = new Map(inner.subst);
          const lines = copies.map((state) => {
            const copy = `previous${upperFirst(state)}`;
            inner.subst.set(state, copy);
            return `const ${copy} = ${mode === "script" ? `${state}.value` : state};`;
          });
          // On its own line when the body's statements are (a one-line body keeps it on that line).
          const first = (body.body as AnyNode[])[0];
          const ownLine = first && mode === "script" && this.source.slice(body.start as number, first.start as number).includes("\n");
          const pad = ownLine ? `\n${" ".repeat(this.lineIndent(first.start as number))}` : " ";
          edits.push({ start: (body.start as number) + 1, end: (body.start as number) + 1, text: `${lines.map((line) => `${pad}${line}`).join("")}` });
        }
      }
    }
    for (const [childKey, child] of childNodes(node)) this.collect(child, node, childKey, mode, inner, scope, edits, quote);
  }

  /**
   * `let title; let content;` then an if / else chain whose every branch sets them (`content = <>…</>`, or
   * `({ main, body } = accountPage(page))`): each becomes one value. Markup is drawn where it is used, under the chain's
   * conditions; any other value is a computed of the same conditions. A branch's consts read as their expressions.
   * Returns the statements it takes: the `let`s (no output) and the if (a `LetChain` statement per value).
   */
  private letChains(statements: AnyNode[]): Map<AnyNode, AnyNode | null> {
    const taken = new Map<AnyNode, AnyNode | null>();
    const lets = new Map<string, AnyNode>();
    // How the component reads `name` outside the chain that sets it: drawn in the markup (`{content}`, `{a ? content : null}`),
    // spread onto an element (`{...header}`), or read by code (`pageHeader(view)`, `{ ...rest, body }`).
    const usesOf = (name: string, chain: AnyNode) => {
      const uses = new Set<"drawn" | "spread" | "code">();
      const visit = (node: AnyNode, parents: Array<[AnyNode, string]>) => {
        if (node === chain || (node.type === "VariableDeclaration" && node.kind === "let")) return;
        const [parent, key] = parents[parents.length - 1] ?? [null, ""];
        if (node.type === "Identifier" && nameOf(node) === name && isReference(parent, key)) {
          let at = parents.length - 1;
          while (at >= 0 && (["ParenthesizedExpression", "ConditionalExpression"].includes(parents[at][0].type) && parents[at][1] !== "test"
            || (parents[at][0].type === "LogicalExpression" && parents[at][1] === "right"))) at -= 1;
          const holder = parents[at]?.[0];
          uses.add(holder?.type === "JSXExpressionContainer" ? "drawn" : holder?.type === "JSXSpreadAttribute" ? "spread" : "code");
        }
        childNodes(node).forEach(([childKey, child]) => visit(child, [...parents, [node, childKey]]));
      };
      statements.forEach((statement) => visit(statement, []));
      return uses;
    };
    statements.forEach((chain) => {
      // `let overlays: ReactNode = null;`: a branch that leaves it draws nothing, as the null does.
      if (chain.type === "VariableDeclaration" && chain.kind === "let" && (chain.declarations as AnyNode[]).every((declarator) => (declarator.id as AnyNode).type === "Identifier" && (!declarator.init || isEmpty(declarator.init as AnyNode)))) {
        for (const declarator of chain.declarations as AnyNode[]) lets.set(nameOf(declarator.id as AnyNode), chain);
      }
      if (chain.type !== "IfStatement" || !lets.size) return;
      const names = [...lets.keys()];
      // Each branch: its consts, then what it sets each name to.
      type Branch = { test: AnyNode | null; locals: AnyNode[]; values: Map<string, { node: AnyNode; member?: string }> };
      const branches: Branch[] = [];
      let current: AnyNode | null = chain;
      while (current) {
        const block = current.type === "IfStatement" ? (current.consequent as AnyNode) : current;
        const items = block.type === "BlockStatement" ? (block.body as AnyNode[]) : [block];
        const branch: Branch = { test: current.type === "IfStatement" ? (current.test as AnyNode) : null, locals: [], values: new Map() };
        for (const item of items) {
          const expression = item.type === "ExpressionStatement" ? (item.expression as AnyNode) : null;
          const assigned = expression?.type === "AssignmentExpression" && expression.operator === "=" ? expression : null;
          const target = assigned?.left as AnyNode | undefined;
          if (item.type === "VariableDeclaration" && item.kind === "const") branch.locals.push(...(item.declarations as AnyNode[]));
          else if (target?.type === "Identifier" && names.includes(nameOf(target))) branch.values.set(nameOf(target), { node: assigned?.right as AnyNode });
          else if (target?.type === "ObjectPattern" && (target.properties as AnyNode[]).every((property) => property.type === "ObjectProperty" && (property.value as AnyNode).type === "Identifier" && names.includes(nameOf(property.value as AnyNode)))) {
            for (const property of target.properties as AnyNode[]) branch.values.set(nameOf(property.value as AnyNode), { node: assigned?.right as AnyNode, member: nameOf(property.key as AnyNode) });
          } else return;
        }
        branches.push(branch);
        current = current.type === "IfStatement" ? ((current.alternate as AnyNode | null) ?? null) : null;
      }
      if (!branches.every((branch) => branch.locals.every((local) => (local.id as AnyNode).type === "Identifier" && local.init))) return;
      // A branch's const holding JSX (`const latest = <RowCard …/>`) reads as its h() in a computed: no value is drawn in place.
      const jsxLocals = branches.some((branch) => branch.locals.some((local) => hasJsx(local.init as AnyNode)));
      // The lets this chain sets: their declarations go (each value is declared where the chain stood).
      const set = names.filter((name) => branches.some((branch) => branch.values.has(name)));
      if (!set.length) return;
      for (const name of set) {
        taken.set(lets.get(name) as AnyNode, null);
        lets.delete(name);
      }
      const values: AnyNode[] = [];
      for (const name of set) {
        const parts = branches.map((branch) => ({ test: branch.test, locals: branch.locals, value: branch.values.get(name) }));
        // Markup is drawn in place, unless code reads it (then a computed holds its vnodes, which the markup draws with
        // `<component :is>`). Objects that carry markup (`view = { title, body: <RowCard/> }`) are data the code reads
        // (`pageHeader(view)`, `view.body`), a computed whose JSX is h(); only spread onto an element (`{...header}`) is
        // each branch's object drawn there, as its own element.
        const objects = parts.every((part) => !part.value || (!part.value.member && part.value.node.type === "ObjectExpression"));
        const holds = parts.some((part) => part.value && (hasJsx(part.value.node) || (part.value.member && this.returnsMarkupMember(part.value.node, part.value.member))));
        const uses = usesOf(name, chain);
        const markup = holds && !jsxLocals && !uses.has("code") && (!objects || (uses.has("spread") && !uses.has("drawn")));
        if (holds && !markup && !objects) this.vnodeValues.set(name, parts.every((part) => part.value && isJsx(part.value.node)) ? "vnode" : "mixed");
        if (markup) {
          // Drawn in place: a condition chain whose branches carry their consts (a ScopedValue).
          let body: AnyNode = { type: "NullLiteral" } as AnyNode;
          for (const part of [...parts].reverse()) {
            const scoped = part.value ? ({ type: "ScopedValue", value: part.value.node, member: part.value.member, locals: part.locals } as unknown as AnyNode) : ({ type: "NullLiteral" } as AnyNode);
            body = part.test ? ({ type: "ConditionalExpression", test: part.test, consequent: scoped, alternate: body } as unknown as AnyNode) : scoped;
          }
          this.macros.set(name, { params: [], defaults: [], rest: false, locals: [], body });
        } else {
          values.push({ type: "LetChain", name, parts, start: chain.start, end: chain.end, loc: chain.loc, leadingComments: chain.leadingComments } as unknown as AnyNode);
        }
      }
      taken.set(chain, values.length ? ({ type: "LetChains", chains: values, start: chain.start, end: chain.end, loc: chain.loc } as unknown as AnyNode) : null);
      this.chainSources.push(chain);
    });
    return taken;
  }

  /** The paths (`editing`, `product.was`) a condition proves set when it is `truthy`, or when it is not. */
  private provenPaths(test: AnyNode, truthy: boolean): string[] {
    const own = pathOf(test);
    // `const running = percent !== null` read as the test: what its condition proves, which TypeScript sees in React only.
    const alias = test.type === "Identifier" ? this.conditions.get(nameOf(test)) : undefined;
    if (alias && this.reactive.has(nameOf(test))) return [...(truthy ? [own as string] : []), ...this.provenPaths(alias, truthy).map((path) => (path.startsWith("!") ? path : `!${path}`))];
    if (own) return truthy ? [own] : [];
    if (test.type === "UnaryExpression" && test.operator === "!") return this.provenPaths(test.argument as AnyNode, !truthy);
    if (test.type === "LogicalExpression" && test.operator === (truthy ? "&&" : "||")) return [...this.provenPaths(test.left as AnyNode, truthy), ...this.provenPaths(test.right as AnyNode, truthy)];
    const nothing = (node: AnyNode) => node.type === "NullLiteral" || (node.type === "Identifier" && node.name === "undefined");
    if (test.type === "BinaryExpression" && pathOf(test.left as AnyNode) && nothing(test.right as AnyNode)) {
      const equal = test.operator === "===" || test.operator === "==";
      const differs = test.operator === "!==" || test.operator === "!=";
      if ((equal && !truthy) || (differs && truthy)) return [pathOf(test.left as AnyNode) as string];
    }
    return [];
  }

  /**
   * The states a function sets (outside the functions inside it) and reads after that: React's code reads the value of
   * its render there, Vue's ref the value just set.
   */
  private snapshots(fn: AnyNode): string[] {
    const sets = new Map<string, number>();
    const found = new Set<string>();
    const walk = (node: AnyNode, nested: boolean, parent: AnyNode | null, key: string) => {
      if (node !== fn && isFunction(node)) nested = true;
      if (!nested && node.type === "CallExpression" && (node.callee as AnyNode).type === "Identifier" && this.setters.has(nameOf(node.callee as AnyNode))) {
        const state = this.setters.get(nameOf(node.callee as AnyNode)) as string;
        if (!sets.has(state)) sets.set(state, node.end as number);
      }
      if (node.type === "Identifier" && isReference(parent, key) && sets.has(nameOf(node)) && (node.start as number) > (sets.get(nameOf(node)) as number)) found.add(nameOf(node));
      childNodes(node).forEach(([childKey, child]) => walk(child, nested, node, childKey));
    };
    walk(fn.body as AnyNode, false, fn, "body");
    return [...found];
  }

  /** An expression for a template attribute: string literals single-quoted, the rest escaped for double quotes. */
  private attributeExpression(node: AnyNode, context: Context): string {
    return this.rewrite(node, "template", context, true).replace(/"/g, "&quot;").replace(/\s*\n\s*/g, " ");
  }

  /* ── JSX as a value → h() ── */

  /** The indentation of the source line `position` is on. */
  private lineIndent(position: number): number {
    const start = this.source.lastIndexOf("\n", position - 1) + 1;
    return (/^ */.exec(this.source.slice(start)) as RegExpExecArray)[0].length;
  }

  /** An expression of the snippet as a Doc (rewritten for `mode`; JSX inside it becomes h() calls). */
  private codeDoc(node: AnyNode, mode: Mode, context: Context, shadow: Set<string>, quote: boolean): Doc {
    return atom(this.rewrite(node, mode, context, quote, shadow), this.lineIndent(node.start as number));
  }

  /** JSX in code as h() calls, printed where it stood. */
  private hJsx(node: AnyNode, mode: Mode, context: Context, shadow: Set<string>, quote: boolean): string {
    const doc = this.jsxDoc(node, mode, context, shadow, quote);
    const start = node.start as number;
    return printDoc(doc, this.lineIndent(start), start - (this.source.lastIndexOf("\n", start - 1) + 1));
  }

  /** An element or a fragment as h(): a fragment of several nodes is Vue's Fragment. */
  private jsxDoc(node: AnyNode, mode: Mode, context: Context, shadow: Set<string>, quote: boolean): Doc {
    this.vueImports.add("h");
    const call = (...args: Doc[]): Doc => ({ kind: "call", head: "h", args });
    const pair = (key: string, value: Doc): Doc => (flatDoc(value) === key ? atom(key) : { kind: "pair", key: objectKey(key, quote), value });
    const code = (value: AnyNode) => this.codeDoc(value, mode, context, shadow, quote);
    if (node.type === "JSXFragment") {
      const children = this.childDocs(node.children as AnyNode[], mode, context, shadow, quote);
      if (children.length === 1) return children[0];
      this.vueImports.add("Fragment");
      return call(atom("Fragment"), { kind: "list", open: "[", items: children });
    }
    const opening = node.openingElement as AnyNode;
    if ((opening.name as AnyNode).type !== "JSXIdentifier") return fail("the markup uses a namespaced or member tag");
    const tag = nameOf(opening.name as AnyNode);
    const attributes = opening.attributes as AnyNode[];
    if (tag === this.fragment) {
      const key = attributes.find((attribute) => attribute.type === "JSXAttribute" && nameOf(attribute.name as AnyNode) === "key");
      if (attributes.length > (key ? 1 : 0)) return fail("a Fragment takes more than a key");
      this.vueImports.add("Fragment");
      const keyValue = key ? (((key.value as AnyNode).expression as AnyNode) ?? (key.value as AnyNode)) : null;
      const children = this.childDocs(node.children as AnyNode[], mode, context, shadow, quote);
      return call(atom("Fragment"), keyValue ? { kind: "list", open: "{", items: [pair("key", code(keyValue))] } : atom("null"), { kind: "list", open: "[", items: children });
    }
    const isComponent = /^[A-Z]/.test(tag);
    const local = isComponent ? this.locals.get(tag) : undefined;
    if (isComponent && !local && !this.library.has(tag)) return fail(`<${tag}> is not a Zen component`);
    const api = isComponent && !local ? this.api.components[tag] : undefined;
    if (isComponent && !local && !api) return fail(`${tag} isn't in @zen-ds/vue yet`);
    const expanded = isComponent ? this.expandSpread(node, mode, context, shadow, quote) : null;
    if (expanded) {
      // `{...avatarOf(p)}` whose objects carry children: one element per object, chosen as the helper chooses.
      let result = this.jsxDoc(expanded[expanded.length - 1].node, mode, context, shadow, quote);
      for (const branch of expanded.slice(0, -1).reverse()) {
        const test = grouped(this.rewrite(branch.test as AnyNode, mode, branch.context, quote, shadow));
        result = { kind: "cond", test, then: this.jsxDoc(branch.node, mode, context, shadow, quote), otherwise: result };
      }
      return result;
    }
    const props: Doc[] = [];
    const slots: Doc[] = [];
    for (const attribute of attributes) {
      const own = (attribute.context as Context | undefined) ?? context;
      const ownCode = (value: AnyNode) => this.codeDoc(value, mode, own, shadow, quote);
      if (attribute.type === "JSXSpreadAttribute") {
        if (isComponent && this.spreadsChildren(attribute.argument as AnyNode)) return fail(`a spread gives <${tag}> its children, which Vue takes as a slot`);
        props.push(atom(`...${grouped(this.rewrite(attribute.argument as AnyNode, mode, own, quote, shadow))}`));
        continue;
      }
      if ((attribute.name as AnyNode).type !== "JSXIdentifier") return fail("the markup uses a namespaced attribute");
      const name = nameOf(attribute.name as AnyNode);
      const raw = attribute.value as AnyNode | null;
      const value = raw?.type === "JSXExpressionContainer" ? (raw.expression as AnyNode) : raw;
      if (name === "key") { props.push(pair("key", value ? ownCode(value) : atom("true"))); continue; }
      if (name === "ref") {
        if (!value) return fail("a ref has no value");
        // The template unwraps a ref: h() there sets it through a function, as a template ref of a list does.
        // A helper's parameter typed React's Ref or RefObject (`titleRef: Ref<HTMLSpanElement>`) is a `{ current }` too.
        const target = value.type === "Identifier" ? this.refs.get(nameOf(value)) ?? (this.refTypedParams().has(nameOf(value)) ? "object" : undefined) : undefined;
        // React 19's ref prop on a component of the snippet's own is its `elementRef`.
        const key = local?.refKind ? ELEMENT_REF : "ref";
        if (target === "object") {
          props.push(pair(key, atom(this.objectRef(nameOf(value), local ? local.refKind === "component" : isComponent))));
        } else if (value.type === "MemberExpression") {
          props.push(pair(key, atom(this.objectRef(this.rewrite(value, mode, enterFunction(own), quote, shadow), local ? local.refKind === "component" : isComponent, "HTMLElement"))));
        } else if (mode === "template" && (target === "element" || target === "component")) {
          const type = target === "component" ? "ComponentPublicInstance" : this.refTypes.get(nameOf(value)) ?? "HTMLElement";
          if (target === "component") this.vueTypeImports.add("ComponentPublicInstance");
          props.push(pair(key, atom(`(element) => { ${nameOf(value)} = element as ${type} | null; }`)));
        } else {
          props.push(pair(key, isFunction(value) ? atom(this.callbackRef(value, tag, mode, own, shadow, quote), this.lineIndent(value.start as number)) : ownCode(value)));
        }
        continue;
      }
      if (/^on[A-Z]/.test(name) && value) {
        // A component's event keeps React's name (`onValueChange`); a DOM event is Vue's `on` + its name (`onKeydown`).
        const { event, component } = this.eventName(name, tag, api, Boolean(local), changeIsInput(tag, attributes));
        props.push(pair(`on${upperFirst(event)}`, atom(this.handlerCode(name, value, tag, component, mode, own, shadow, quote), this.lineIndent(value.start as number))));
        continue;
      }
      const slotName = local ? local.slots.get(name) : api?.slots.includes(name) ? name : undefined;
      const markup = Boolean(value && value.type !== "StringLiteral" && (hasJsx(value) || this.isMacroUse(value, own)));
      // A name Vue takes only as a slot (`trailing`, `meta`) is one whatever its value (`slots.trailing?.()`, a const).
      if (value && slotName && (local || (value.type !== "StringLiteral" && this.holdsMarkup(value, own)) || this.readsNodeField(value) || (api && !api.props.includes(name)))) { slots.push(this.slotDoc(slotName, value, mode, own, shadow, quote)); continue; }
      if (markup && !local) {
        // A node prop Vue takes as data (a vnode), not as a slot.
        if (!api) return fail(`<${tag}> takes JSX in ${name}`);
        if (!api.props.includes(name)) return fail(`Vue's ${tag} has no ${name} yet`);
        props.push(pair(name, this.valueDoc(value as AnyNode, mode, own, shadow, quote)));
        continue;
      }
      const isOwn = /^(aria|data)-/.test(name) || name === "className" || name === "style";
      if (api && api.react.includes(name) && !api.props.includes(name) && !isOwn) fail(`Vue's ${tag} has no ${name} yet`);
      const vueName = name === "className" ? "class" : local || (api?.props.includes(name) && !isOwn) ? name : DOM_ATTRIBUTES[name] ?? name;
      if (!value) props.push(pair(vueName, atom("true")));
      else if (value.type === "StringLiteral") props.push(pair(vueName, atom(quoted(value.value as string, quote))));
      else props.push(pair(vueName, ownCode(value)));
    }
    // A render prop given as content (`{(narrow) => …}`) is the scoped slot's function itself.
    const renderProp = local?.scoped?.has("default") ? this.renderProp(node) : null;
    if (renderProp) slots.push({ kind: "pair", key: "default", value: atom(this.renderPropCode(renderProp, local?.renderPropTypes ?? [], mode, enterFunction(context), shadow, quote), this.lineIndent(renderProp.start as number)) });
    // A component's content is a slot function: what a v-if proved is forgotten inside it.
    const children = renderProp ? [] : this.childDocs(node.children as AnyNode[], mode, isComponent ? enterFunction(context) : context, shadow, quote);
    const propsDoc: Doc = props.length ? { kind: "list", open: "{", items: props } : atom("null");
    // `<a {...rest} />` in a component typed with React's DOM attributes: React's children came in the rest.
    const restSpread = this.restChildren && attributes.some((attribute) => attribute.type === "JSXSpreadAttribute" && (attribute.argument as AnyNode).type === "Identifier" && nameOf(attribute.argument as AnyNode) === this.restChildren);
    if (!isComponent && restSpread && !children.length) children.push(atom("slots.default?.()"));
    if (!isComponent) {
      if (!children.length) return props.length ? call(atom(quoted(tag, quote)), propsDoc) : call(atom(quoted(tag, quote)));
      const only = children.length === 1 && children[0].kind === "atom" && /^["'`]/.test(children[0].text) ? children[0] : null;
      return call(atom(quoted(tag, quote)), ...(props.length ? [propsDoc] : []), only ?? { kind: "list", open: "[", items: children });
    }
    // A component's content is its default slot, a function as Vue's render functions take it.
    const body = (docs: Doc[]): Doc => (docs.length === 1 ? docs[0] : { kind: "list", open: "[", items: docs });
    if (children.length) slots.push({ kind: "pair", key: "default", value: { kind: "arrow", head: "()", body: body(children) } });
    if (!slots.length) return props.length ? call(atom(tag), propsDoc) : call(atom(tag));
    // A scoped slot stays in the object: h() types a bare function as content that takes no arguments.
    const only = slots.length === 1 && slots[0].kind === "pair" && slots[0].key === "default" && !renderProp ? slots[0].value : null;
    return call(atom(tag), propsDoc, only ?? { kind: "list", open: "{", items: slots });
  }

  /** A node prop's value as a vnode: an element as h(), anything else as code (whose JSX becomes h()). */
  private valueDoc(value: AnyNode, mode: Mode, context: Context, shadow: Set<string>, quote: boolean): Doc {
    return isJsx(value) ? this.jsxDoc(value, mode, context, shadow, quote) : this.codeDoc(value, mode, context, shadow, quote);
  }

  /** A node prop as a slot function; one drawn only on a condition (`a && <X/>`) is passed only then, as React's is. */
  private slotDoc(name: string, value: AnyNode, mode: Mode, context: Context, shadow: Set<string>, quote: boolean): Doc {
    const slot = (content: Doc): Doc => ({ kind: "arrow", head: "()", body: content });
    const key = objectKey(name, quote);
    if (value.type === "LogicalExpression" && value.operator === "&&") {
      const test = this.rewrite(value.left as AnyNode, mode, context, quote, shadow);
      return { kind: "pair", key, value: { kind: "cond", test: grouped(test), then: slot(this.valueDoc(value.right as AnyNode, mode, enterFunction(guarded(context, this.provenPaths(value.left as AnyNode, true))), shadow, quote)), otherwise: atom("undefined") } };
    }
    if (value.type === "ConditionalExpression" && isEmpty(value.alternate as AnyNode)) {
      const test = this.rewrite(value.test as AnyNode, mode, context, quote, shadow);
      return { kind: "pair", key, value: { kind: "cond", test: grouped(test), then: slot(this.valueDoc(value.consequent as AnyNode, mode, enterFunction(guarded(context, this.provenPaths(value.test as AnyNode, true))), shadow, quote)), otherwise: atom("undefined") } };
    }
    if (value.type === "ConditionalExpression" && isEmpty(value.consequent as AnyNode)) {
      const test = this.rewrite(value.test as AnyNode, mode, context, quote, shadow);
      return { kind: "pair", key, value: { kind: "cond", test: grouped(test), then: atom("undefined"), otherwise: slot(this.valueDoc(value.alternate as AnyNode, mode, enterFunction(guarded(context, this.provenPaths(value.test as AnyNode, false))), shadow, quote)) } };
    }
    if (value.type === "StringLiteral") return { kind: "pair", key, value: slot(atom(quoted(value.value as string, quote))) };
    return { kind: "pair", key, value: slot(this.valueDoc(value, mode, enterFunction(context), shadow, quote)) };
  }

  /**
   * `<Avatar size="md" {...avatarOf(p)} />`, where a module helper returns objects that carry `children`
   * (`p.photo ? { theme: "photo", src: p.photo } : { theme: p.theme, children: initials(p.name) }`): Vue takes children as
   * a slot, so each object becomes its own element (its properties as attributes, `children` as content) under the
   * helper's condition. Attributes after the spread win over it, as in React. Null when the spread is not that shape.
   * The same for the objects a let chain sets (`<PageHeader {...header} />`, `header = { title, meta: <Badge/> }` in a
   * branch): one element per branch, under the chain's conditions, the branch's consts read as their expressions.
   */
  private expandSpread(node: AnyNode, mode: Mode, context: Context, shadow: Set<string>, quote: boolean): Array<{ test: AnyNode | null; node: AnyNode; context: Context }> | null {
    const opening = node.openingElement as AnyNode;
    const attributes = opening.attributes as AnyNode[];
    const unwrap = (value: AnyNode): AnyNode => (value.type === "TSAsExpression" || value.type === "TSSatisfiesExpression" || value.type === "ParenthesizedExpression" ? unwrap(value.expression as AnyNode) : value);
    // Each object the spread may give, with the context its values read in and the one its test reads in.
    type Leaf = { test: AnyNode | null; object: AnyNode; own: Context; before: Context };
    const leaves: Leaf[] = [];
    let index = attributes.findIndex((attribute) => attribute.type === "JSXSpreadAttribute" && this.chainObjects(attribute.argument as AnyNode, context));
    let callee: string | null = null;
    if (index >= 0) {
      let before = context;
      for (const part of this.chainObjects(attributes[index].argument as AnyNode, context) ?? []) {
        const inside = part.test ? guarded(before, this.provenPaths(part.test, true)) : before;
        const subst = new Map(inside.subst);
        for (const local of part.locals) subst.set(nameOf(local.id as AnyNode), this.localValue(local, mode, { ...inside, subst }, quote, shadow));
        leaves.push({ test: part.test, object: part.object, own: { ...inside, subst }, before });
        if (part.test) before = guarded(before, this.provenPaths(part.test, false));
      }
    } else {
      index = attributes.findIndex((attribute) => attribute.type === "JSXSpreadAttribute" && this.spreadsChildren(attribute.argument as AnyNode));
      if (index < 0) return null;
      const call = attributes[index].argument as AnyNode;
      callee = call.type === "CallExpression" && (call.callee as AnyNode).type === "Identifier" ? nameOf(call.callee as AnyNode) : null;
      const helper = callee ? this.values.get(callee) : undefined;
      if (!helper || helper.type !== "ArrowFunctionExpression" || !(helper.params as AnyNode[]).every((param) => param.type === "Identifier")) return null;
      let body = helper.body as AnyNode;
      if (body.type === "BlockStatement") {
        const statements = body.body as AnyNode[];
        if (statements.length !== 1 || statements[0].type !== "ReturnStatement" || !statements[0].argument) return null;
        body = statements[0].argument as AnyNode;
      }
      // The helper's parameters read the call's arguments, written for where the element is drawn (as if inside a function:
      // an argument a condition proved set, `row.person`, is read in the element's slots too, where TypeScript forgot it).
      const args = call.arguments as AnyNode[];
      const subst = new Map<string, string>();
      (helper.params as AnyNode[]).forEach((param, at) => subst.set(nameOf(param), args[at] ? grouped(this.rewrite(args[at], mode, enterFunction(context), quote, shadow)) : "undefined"));
      const own: Context = { subst, aliases: context.aliases };
      const walk = (value: AnyNode): boolean => {
        value = unwrap(value);
        if (value.type === "ConditionalExpression") {
          leaves.push({ test: value.test as AnyNode, object: unwrap(value.consequent as AnyNode), own, before: own });
          return unwrap(value.consequent as AnyNode).type === "ObjectExpression" && walk(value.alternate as AnyNode);
        }
        leaves.push({ test: null, object: value, own, before: own });
        return value.type === "ObjectExpression";
      };
      if (!walk(body)) return null;
    }
    const ownChildren = (node.children as AnyNode[]).some((child) => child.type !== "JSXText" || jsxText(child.value as string));
    const branches: Array<{ test: AnyNode | null; node: AnyNode; context: Context }> = [];
    for (const leaf of leaves) {
      const given: AnyNode[] = [];
      let children = node.children as AnyNode[];
      for (const property of leaf.object.properties as AnyNode[]) {
        const key = property.key as AnyNode | undefined;
        const name = property.type === "ObjectProperty" && !property.computed ? (key?.type === "Identifier" ? nameOf(key) : key?.type === "StringLiteral" ? (key.value as string) : null) : null;
        if (!name) return callee ? null : fail("a spread object a let chain sets holds a spread or a method");
        const value = unwrap(property.value as AnyNode);
        const container = { type: "JSXExpressionContainer", expression: value, context: leaf.own } as unknown as AnyNode;
        if (name === "children") { if (!ownChildren) children = [container]; continue; }
        given.push({ type: "JSXAttribute", name: { type: "JSXIdentifier", name }, value: container, context: leaf.own } as unknown as AnyNode);
      }
      // React merges left to right: a later attribute of the same name wins.
      const merged = [...attributes.slice(0, index), ...given, ...attributes.slice(index + 1)];
      const named = (attribute: AnyNode) => (attribute.type === "JSXAttribute" ? nameOf(attribute.name as AnyNode) : null);
      const kept = merged.filter((attribute, at) => !named(attribute) || !merged.slice(at + 1).some((later) => named(later) === named(attribute)));
      branches.push({ test: leaf.test, node: { ...node, openingElement: { ...opening, attributes: kept }, children } as AnyNode, context: leaf.before });
    }
    if (callee) this.expandedHelpers.add(callee);
    return branches;
  }

  /**
   * The objects a let chain sets a name to, spread where it is used (letChains keeps such a name as markup), with each
   * branch's test and consts; a branch that sets nothing spreads nothing. Null for any other spread.
   */
  private chainObjects(node: AnyNode, context: Context): Array<{ test: AnyNode | null; object: AnyNode; locals: AnyNode[] }> | null {
    if (node.type !== "Identifier" || context.subst.has(nameOf(node)) || !this.macros.has(nameOf(node))) return null;
    const leaf = (value: AnyNode) => {
      if (value.type === "NullLiteral") return { object: { type: "ObjectExpression", properties: [] } as unknown as AnyNode, locals: [] as AnyNode[] };
      const scoped = (value.type as string) === "ScopedValue" && !value.member ? (value.value as AnyNode) : null;
      return scoped?.type === "ObjectExpression" ? { object: scoped, locals: value.locals as AnyNode[] } : null;
    };
    const parts: Array<{ test: AnyNode | null; object: AnyNode; locals: AnyNode[] }> = [];
    let current = (this.macros.get(nameOf(node)) as Macro).body;
    while (current.type === "ConditionalExpression") {
      const found = leaf(current.consequent as AnyNode);
      if (!found) return null;
      parts.push({ test: current.test as AnyNode, ...found });
      current = current.alternate as AnyNode;
    }
    const last = leaf(current);
    if (!last || !parts.length) return null;
    parts.push({ test: null, ...last });
    return parts;
  }

  /** The content of an element as h() children: text as strings, expressions as code, elements as h(). */
  private childDocs(nodes: AnyNode[], mode: Mode, context: Context, shadow: Set<string>, quote: boolean): Doc[] {
    const out: Doc[] = [];
    for (const child of nodes) {
      if (child.type === "JSXText") {
        const text = jsxText(child.value as string);
        if (text) out.push(atom(quoted(text, quote)));
      } else if (child.type === "JSXExpressionContainer") {
        const expression = child.expression as AnyNode;
        if (expression.type === "JSXEmptyExpression") continue;
        if (expression.type === "JSXFragment") out.push(...this.childDocs(expression.children as AnyNode[], mode, context, shadow, quote));
        else out.push(this.valueDoc(expression, mode, (child.context as Context | undefined) ?? context, shadow, quote));
      } else if (child.type === "JSXFragment") {
        out.push(...this.childDocs(child.children as AnyNode[], mode, context, shadow, quote));
      } else if (child.type === "JSXElement") {
        out.push(this.jsxDoc(child, mode, context, shadow, quote));
      } else {
        fail("the markup spreads children");
      }
    }
    return out;
  }

  /* ── JSX → template ── */

  /** The nodes an expression in a markup position draws. */
  private jsxValue(node: AnyNode, context: Context): TNode[] {
    if (node.type === "JSXElement") {
      const expanded = this.expandSpread(node, "template", context, new Set(), true);
      if (!expanded) return [this.element(node, context)];
      return expanded.flatMap((branch, index) => {
        const directive = branch.test === null ? "v-else" : `${index ? "v-else-if" : "v-if"}="${this.attributeExpression(branch.test, branch.context)}"`;
        return withDirective([this.element(branch.node, context)], directive);
      });
    }
    if (node.type === "JSXFragment") return this.children(node.children as AnyNode[], context);
    if (isEmpty(node)) return [];
    // A branch of an if / else chain that set a `let` (letChains): its consts read as their expressions.
    if ((node.type as string) === "ScopedValue") {
      const subst = new Map(context.subst);
      for (const local of node.locals as AnyNode[]) subst.set(nameOf(local.id as AnyNode), this.localValue(local, "template", { ...context, subst }, true, new Set()));
      const own = { ...context, subst };
      if (node.member) return [element("component", [`:is="${this.attributeExpression(node.value as AnyNode, own)}.${node.member as string}"`])];
      return this.jsxValue(node.value as AnyNode, own);
    }
    // `[<A key="a"/>, <B key="b"/>]` (a list item of two elements) draws as a fragment does.
    if (node.type === "ArrayExpression" && hasJsx(node)) return (node.elements as AnyNode[]).flatMap((item) => this.jsxValue(item, context));
    if (node.type === "LogicalExpression" && node.operator === "&&" && hasJsx(node.right as AnyNode)) {
      return withDirective(this.jsxValue(node.right as AnyNode, guarded(context, this.provenPaths(node.left as AnyNode, true))), `v-if="${this.attributeExpression(node.left as AnyNode, context)}"`);
    }
    if (node.type === "ConditionalExpression" && hasJsx(node)) return this.conditional(node, context);
    const given = node.type === "Identifier" && !context.subst.has(nameOf(node)) ? context.nodes?.get(nameOf(node)) : undefined;
    if (given) return this.jsxValue(given.node, given.context);
    if (this.isMacroUse(node, context)) {
      try {
        return this.inline(node, context);
      } catch (error) {
        // A helper whose code a template cannot hold (it reads `navigator`) stays in the script as h() calls.
        const name = nameOf(node.type === "CallExpression" ? (node.callee as AnyNode) : node);
        if (!(error instanceof Untranslatable) || !/cannot reach/.test(error.message) || !this.helperStatements.has(name) || hasJsx(node)) throw error;
        this.keepHelper(name);
        const macro = this.macros.get(name) as Macro;
        return [this.vnodeElement(node, context, isJsx(macro.body) ? "vnode" : "mixed")];
      }
    }
    if (node.type === "CallExpression") {
      const loop = this.loop(node, context);
      if (loop) return loop;
    }
    // A value the script builds with h() (a helper that runs code first, a vnode in data): Vue's dynamic component draws it.
    const held = this.holdsVnode(node, context);
    if (held) return [this.vnodeElement(node, context, held)];
    // A field typed as markup (`{row.leading}`) may hold text or a vnode: a function component draws either.
    if (this.readsNodeField(node)) return [element("component", [`:is="() => ${this.attributeExpression(node, enterFunction(context))}"`])];
    if (hasJsx(node)) return fail("the markup builds JSX in a way the template cannot hold");
    return [{ kind: "text", text: `{{ ${this.rewrite(node, "template", context).replace(/\s*\n\s*/g, " ")} }}` }];
  }

  /** `a ? <X/> : b ? <Y/> : <Z/>` → v-if, v-else-if, v-else (a text branch is a <template> holding the text). */
  private conditional(node: AnyNode, context: Context): TNode[] {
    const branches: Array<{ test: AnyNode | null; value: AnyNode }> = [];
    let current = node;
    while (current.type === "ConditionalExpression") {
      branches.push({ test: current.test as AnyNode, value: current.consequent as AnyNode });
      current = current.alternate as AnyNode;
    }
    branches.push({ test: null, value: current });
    while (branches.length && isEmpty(branches[branches.length - 1].value)) branches.pop();
    // Each branch knows what its test proves, and what the tests before it ruled out. A branch that draws nothing
    // (`a ? null : b ? <X/> : <Y/>`) has no element: the branches after it say they need its test false
    // (`v-if="!a && b"`, `v-else-if="!a"`), unless their own test rules it out (`page === "projects"` after
    // `page === "profile"`).
    let before = context;
    let drawn = 0;
    const skipped: AnyNode[] = [];
    return branches.flatMap((branch) => {
      if (isEmpty(branch.value)) {
        skipped.push(branch.test as AnyNode);
        before = guarded(before, this.provenPaths(branch.test as AnyNode, false));
        return [];
      }
      const negations = skipped.filter((test) => !branch.test || !excludes(branch.test, test)).map((test) => `!${grouped(this.attributeExpression(test, context))}`);
      const own = branch.test ? this.attributeExpression(branch.test, before) : null;
      const loose = (test: AnyNode) => ["ConditionalExpression", "AssignmentExpression", "SequenceExpression"].includes(test.type) || (test.type === "LogicalExpression" && test.operator !== "&&");
      const parts = [...negations, ...(own ? [negations.length && loose(branch.test as AnyNode) ? `(${own})` : own] : [])];
      const directive = !parts.length ? "v-else" : `${drawn === 0 ? "v-if" : "v-else-if"}="${parts.join(" && ")}"`;
      drawn += 1;
      const inside = branch.test === null ? before : guarded(before, this.provenPaths(branch.test, true));
      if (branch.test) before = guarded(before, this.provenPaths(branch.test, false));
      return withDirective(this.branch(branch.value, inside), directive);
    });
  }

  private branch(value: AnyNode, context: Context): TNode[] {
    const nodes = this.jsxValue(value, context);
    // A text branch needs an element to carry its directive.
    return nodes.length === 1 && nodes[0].kind === "text" ? [element("template", [], nodes)] : nodes;
  }

  /** `list.map((item, i) => <X key={…}/>)` and `Array.from(n, (_, i) => …)` → v-for. */
  private loop(node: AnyNode, context: Context): TNode[] | null {
    const callee = node.callee as AnyNode;
    const args = node.arguments as AnyNode[];
    let list: string;
    let callback: AnyNode;
    if ((callee.type === "MemberExpression" || callee.type === "OptionalMemberExpression") && !callee.computed && nameOf(callee.property as AnyNode) === "map" && args.length === 1) {
      list = this.attributeExpression(callee.object as AnyNode, context);
      callback = args[0];
    } else if (callee.type === "MemberExpression" && nameOf(callee.object as AnyNode) === "Array" && nameOf(callee.property as AnyNode) === "from" && args.length === 2) {
      list = `Array.from(${this.attributeExpression(args[0], context)})`;
      callback = args[1];
    } else {
      return null;
    }
    // `rows.map(taskRow)`: the helper drawn for each item, its parameters the loop's names.
    if (callback.type === "Identifier" && this.isMacroUse(callback, context)) {
      const macro = this.macros.get(nameOf(callback)) as Macro;
      if (macro.rest || macro.params.length > 2 || !macro.params.length) return fail("a list is drawn by a helper that takes other arguments");
      const inner: Context = { ...context, aliases: new Set([...(context.aliases ?? []), ...macro.params]) };
      const alias = macro.params.length === 1 ? macro.params[0] : `(${macro.params.join(", ")})`;
      return this.forEach(`v-for="${alias} in ${list}"`, this.inline(callback, inner, macro.params), []);
    }
    if (callback.type !== "ArrowFunctionExpression" || (callback.params as AnyNode[]).length > 2) return fail("a list is drawn by something other than an inline arrow function");
    const params = (callback.params as AnyNode[]).map((param) => this.source.slice(param.start as number, param.typeAnnotation ? ((param.typeAnnotation as AnyNode).start as number) : (param.end as number)).trim());
    const alias = params.length === 1 ? params[0] : `(${params.join(", ")})`;
    // The loop's own names hide outer substitutions of the same name.
    const names = new Set((callback.params as AnyNode[]).flatMap((param) => patternNames(param)));
    const subst = new Map([...context.subst].filter(([name]) => !names.has(name)));
    const body = callback.body as AnyNode;
    const comments: string[] = [];
    const inner: Context = { ...context, subst, aliases: new Set([...(context.aliases ?? []), ...names]) };
    let nodes: TNode[];
    if (body.type === "BlockStatement") {
      // Consts read as their expressions (the template has no local variables); an early return
      // (`if (item.kind === "time") return <ChatDateDivider …/>;`) is a v-if branch, the final return its v-else.
      const branches: Array<{ test: AnyNode | null; value: AnyNode; subst: Map<string, string>; before: Map<string, string>; comments: string[] }> = [];
      let own = subst;
      const locals = (statement: AnyNode, into: Map<string, string>, out: string[]) => {
        if (statement.type !== "VariableDeclaration" || statement.kind !== "const") return fail("a list item's function runs code before its markup");
        out.push(...this.commentTexts(statement));
        for (const declarator of statement.declarations as AnyNode[]) {
          if ((declarator.id as AnyNode).type !== "Identifier" || !declarator.init || hasJsx(declarator.init as AnyNode)) return fail("a list item's function keeps JSX or a pattern in a variable");
          into.set(nameOf(declarator.id as AnyNode), grouped(this.rewrite(declarator.init as AnyNode, "template", { ...inner, subst: into }, true)));
        }
      };
      for (const statement of body.body as AnyNode[]) {
        if (statement.type === "ReturnStatement") {
          if (!statement.argument) return fail("a list item's function does not end by returning its markup");
          branches.push({ test: null, value: statement.argument as AnyNode, subst: own, before: own, comments: this.commentTexts(statement) });
          break;
        }
        if (statement.type === "IfStatement" && !statement.alternate && exits(statement.consequent as AnyNode)) {
          const block = statement.consequent.type === "BlockStatement" ? (statement.consequent.body as AnyNode[]) : [statement.consequent as AnyNode];
          const end = block[block.length - 1];
          if (end.type !== "ReturnStatement" || !end.argument) return fail("a list item's function runs code before its markup");
          const scoped = new Map(own);
          const branchComments = this.commentTexts(statement);
          block.slice(0, -1).forEach((item) => locals(item, scoped, branchComments));
          branches.push({ test: statement.test as AnyNode, value: end.argument as AnyNode, subst: scoped, before: own, comments: [...branchComments, ...this.commentTexts(end)] });
          continue;
        }
        own = new Map(own);
        locals(statement, own, comments);
      }
      if (!branches.length || branches[branches.length - 1].test !== null) return fail("a list item's function does not end by returning its markup");
      if (branches.length === 1) {
        comments.push(...branches[0].comments);
        nodes = this.jsxValue(branches[0].value, { ...inner, subst: branches[0].subst });
      } else {
        let ruled = inner;
        nodes = branches.flatMap((branch, index) => {
          const test = branch.test ? this.attributeExpression(branch.test, { ...ruled, subst: branch.before }) : "";
          const directive = branch.test === null ? "v-else" : `${index ? "v-else-if" : "v-if"}="${test}"`;
          const proven = branch.test ? guarded(ruled, this.provenPaths(branch.test, true)) : ruled;
          if (branch.test) ruled = guarded(ruled, this.provenPaths(branch.test, false));
          const drawn = this.jsxValue(branch.value, { ...proven, subst: branch.subst });
          return [...branch.comments.map((text) => ({ kind: "comment" as const, text })), ...withDirective(drawn.length ? drawn : [element("template")], directive)];
        });
      }
    } else {
      nodes = this.jsxValue(body, inner);
    }
    return this.forEach(`v-for="${alias} in ${list}"`, nodes, comments);
  }

  /** A list's nodes under its v-for: on the one element it draws, else on a <template> (with the key Vue wants there). */
  private forEach(directive: string, nodes: TNode[], comments: string[]): TNode[] {
    const out: TNode[] = comments.map((text) => ({ kind: "comment" as const, text }));
    const drawn = nodes.filter((child) => child.kind !== "comment");
    const single = drawn.length === 1 && drawn[0].kind === "element" && !isConditional(drawn[0]) ? drawn[0] : null;
    const keyOf = (attrs: string[]) => attrs.findIndex((attr) => attr.startsWith(":key=") || attr.startsWith("key="));
    if (single) {
      single.attrs.unshift(directive);
      const index = keyOf(single.attrs);
      // :key right after v-for, as Vue's style guide writes it.
      if (index > 1) single.attrs.splice(1, 0, ...single.attrs.splice(index, 1));
      return [...out, ...nodes];
    }
    // Several nodes or a condition: a <template v-for> holds them, and Vue wants the key on that template.
    let key: string | undefined;
    const moveKeys = (list: TNode[]) => list.forEach((child) => {
      if (child.kind !== "element") return;
      const index = keyOf(child.attrs);
      if (index >= 0) { key ??= child.attrs[index]; child.attrs.splice(index, 1); }
      if (child.tag === "template") moveKeys(child.children);
    });
    moveKeys(nodes);
    return [...out, element("template", [directive, ...(key ? [key] : [])], nodes)];
  }

  /** The computed-ref hooks (`useAppShell`) called inside an expression, not as the whole of it. */
  private embeddedHooks(node: AnyNode): string[] {
    const found = new Set<string>();
    const walk = (child: AnyNode, whole: boolean) => {
      if (child.type === "CallExpression" && (child.callee as AnyNode).type === "Identifier" && REF_HOOKS[nameOf(child.callee as AnyNode)] && !whole) found.add(nameOf(child.callee as AnyNode));
      childNodes(child).forEach(([, next]) => walk(next, false));
    };
    walk(node, true);
    return [...found];
  }

  /** `name`, or `name2`, `name3`… when the snippet declares it already. */
  private freshName(name: string): string {
    let candidate = name;
    for (let index = 2; this.declaredNames.has(candidate) || [...this.hookVars.values()].includes(candidate); index += 1) candidate = `${name}${index}`;
    return candidate;
  }

  /** The setup lines for the computed-ref hooks an expression calls (`const appShell = useAppShell();`), once each. */
  private hookLines(node: AnyNode): string {
    return this.embeddedHooks(node).filter((name) => !this.hookLinesWritten.has(name)).map((name) => {
      this.hookLinesWritten.add(name);
      return `const ${this.hookVars.get(name)} = ${name}();\n`;
    }).join("");
  }

  /**
   * True when an expression reads a field the snippet's types declare as markup (`row.leading`, `leading: ReactNode`), or
   * a name destructured from one (`({ leading, ...row }) =>`, `({ description }: View) =>`).
   */
  private readsNodeField(node: AnyNode): boolean {
    if (!this.nodeFields) {
      this.nodeFields = new Set();
      this.nodeBindings = new Set();
      const markup = (type: AnyNode): boolean => type.type === "TSTypeReference" && (type.typeName as AnyNode).type === "Identifier" && ["ReactNode", "ReactElement"].includes(this.reactTypes.get(nameOf(type.typeName as AnyNode)) ?? "")
        || (type.type === "TSUnionType" && (type.types as AnyNode[]).some(markup));
      const visit = (child: AnyNode) => {
        const key = child.key as AnyNode | undefined;
        const type = (child.typeAnnotation as AnyNode | undefined)?.typeAnnotation as AnyNode | undefined;
        if (child.type === "TSPropertySignature" && key?.type === "Identifier" && type && markup(type)) this.nodeFields?.add(nameOf(key));
        Object.entries(child).forEach(([field, value]) => {
          if (META.has(field)) return;
          for (const item of Array.isArray(value) ? value : [value]) if (item && typeof item === "object" && typeof (item as AnyNode).type === "string") visit(item as AnyNode);
        });
      };
      if (this.program) visit(this.program);
      const bind = (child: AnyNode) => {
        for (const property of child.type === "ObjectPattern" ? (child.properties as AnyNode[]) : []) {
          const key = property.key as AnyNode | undefined;
          const value = property.value as AnyNode | undefined;
          const local = value?.type === "AssignmentPattern" ? (value.left as AnyNode) : value;
          if (property.type === "ObjectProperty" && !property.computed && key?.type === "Identifier" && this.nodeFields?.has(nameOf(key)) && local?.type === "Identifier") this.nodeBindings?.add(nameOf(local));
        }
        childNodes(child).forEach(([, next]) => bind(next));
      };
      if (this.program) bind(this.program);
    }
    if (node.type === "Identifier") return Boolean(this.nodeBindings?.has(nameOf(node)));
    return (node.type === "MemberExpression" || node.type === "OptionalMemberExpression") && !node.computed && this.nodeFields.has(nameOf(node.property as AnyNode));
  }

  /**
   * A render prop as h()'s slot function. Its arguments take the types the component's props give them (`(narrow: boolean)`):
   * h() leaves a slot function's arguments untyped, where React typed them from the prop.
   */
  private renderPropCode(fn: AnyNode, types: string[], mode: Mode, context: Context, shadow: Set<string>, quote: boolean): string {
    const params = fn.params as AnyNode[];
    if (fn.type !== "ArrowFunctionExpression" || params.some((param) => param.typeAnnotation || param.type !== "Identifier")) return this.rewrite(fn, mode, context, quote, shadow);
    const names = new Set(params.map((param) => nameOf(param)));
    const body = fn.body as AnyNode;
    const code = this.rewrite(body, mode, { ...context, subst: new Map([...context.subst].filter(([name]) => !names.has(name))) }, quote, new Set([...shadow, ...names]));
    const head = `(${params.map((param, index) => `${nameOf(param)}${types[index] ? `: ${types[index]}` : ""}`).join(", ")})`;
    return `${head} => ${body.type !== "BlockStatement" && code.startsWith("{") ? `(${code})` : code}`;
  }

  /** The function an element's only content is (`<Section>{(narrow) => …}</Section>`), else null. */
  private renderProp(node: AnyNode): AnyNode | null {
    const content = (node.children as AnyNode[]).filter((child) => (child.type !== "JSXText" || jsxText(child.value as string)) && !(child.type === "JSXExpressionContainer" && (child.expression as AnyNode).type === "JSXEmptyExpression"));
    const expression = content.length === 1 && content[0].type === "JSXExpressionContainer" ? (content[0].expression as AnyNode) : null;
    return expression && (expression.type === "ArrowFunctionExpression" || expression.type === "FunctionExpression") ? expression : null;
  }

  /** True when every read of `name` in `node` calls it (`children(narrow)`). */
  private onlyCalled(node: AnyNode, name: string): boolean {
    let ok = true;
    const visit = (child: AnyNode, parent: AnyNode | null, key: string) => {
      if (child.type === "Identifier" && nameOf(child) === name && isReference(parent, key) && !(parent?.type === "CallExpression" && key === "callee")) ok = false;
      childNodes(child).forEach(([childKey, next]) => visit(next, child, childKey));
    };
    visit(node, null, "");
    return ok;
  }

  /** The parameters of the snippet's functions typed React's Ref or RefObject (`titleRef: Ref<HTMLSpanElement>`). */
  private refTypedParams(): Set<string> {
    if (this.refParamNames) return this.refParamNames;
    const names = new Set<string>();
    const visit = (node: AnyNode) => {
      for (const param of isFunction(node) ? (node.params as AnyNode[]) : []) {
        const type = (param.typeAnnotation as AnyNode | undefined)?.typeAnnotation as AnyNode | undefined;
        const typeName = type?.type === "TSTypeReference" ? (type.typeName as AnyNode) : null;
        if (param.type === "Identifier" && typeName?.type === "Identifier" && ["Ref", "RefObject", "MutableRefObject"].includes(this.reactTypes.get(nameOf(typeName)) ?? "")) names.add(nameOf(param));
      }
      childNodes(node).forEach(([, child]) => visit(child));
    };
    if (this.program) visit(this.program);
    this.refParamNames = names;
    return names;
  }

  /** True when a name is a function the module declares (`function firstFreeMonth()`, `const f = () => …`). */
  private isFunctionName(name: string): boolean {
    const value = this.values.get(name);
    if (value && isFunction(value)) return true;
    return ((this.program?.body as AnyNode[] | undefined) ?? []).some((statement) => statement.type === "FunctionDeclaration" && statement.id && nameOf(statement.id as AnyNode) === name);
  }

  /**
   * Notes a script value that is a vnode (`const summary = <OrderSummary …/>`) or a function returning one in every
   * return (`const bodyOf = (item) => { if (…) return <ChatBubble …/>; … }`). Data with JSX inside is neither: its
   * members may be text.
   */
  private noteVnode(id: AnyNode, init: AnyNode | null) {
    if (!init || id.type !== "Identifier") return;
    const kind = isFunction(init) ? returnsVnodes(init) : isJsx(init) ? "vnode" : markupish(init) ? "mixed" : null;
    if (kind) this.vnodeValues.set(nameOf(id), kind);
  }

  /**
   * What an expression reads of the vnodes the script holds: "vnode" (`summary`, `cta(plan)`), "mixed" when it may be
   * text too (`bodyOf(item)` returns `item.text` for a text message), else null.
   */
  private holdsVnode(node: AnyNode, context: Context): "vnode" | "mixed" | null {
    const root = node.type === "CallExpression" ? (node.callee as AnyNode) : node;
    if (root.type !== "Identifier" || context.subst.has(nameOf(root)) || context.aliases?.has(nameOf(root))) return null;
    return this.vnodeValues.get(nameOf(root)) ?? null;
  }

  /** `<component :is>` drawing a vnode the script holds; one that may be text goes through a function component. */
  private vnodeElement(node: AnyNode, context: Context, kind: "vnode" | "mixed"): TElement {
    return element("component", [`:is="${kind === "mixed" ? `() => ${this.attributeExpression(node, enterFunction(context))}` : this.attributeExpression(node, context)}"`]);
  }

  /** True when a function returns an object literal whose `member` holds markup (`accountPage(page).main`). */
  private returnsMarkupMember(call: AnyNode, member: string): boolean {
    const callee = call.type === "CallExpression" && (call.callee as AnyNode).type === "Identifier" ? nameOf(call.callee as AnyNode) : null;
    const fn = callee ? this.values.get(callee) ?? ((this.program?.body as AnyNode[] | undefined) ?? []).find((statement) => statement.type === "FunctionDeclaration" && statement.id && nameOf(statement.id as AnyNode) === callee) : undefined;
    if (!fn || !isFunction(fn)) return false;
    const objects: AnyNode[] = [];
    const walk = (node: AnyNode) => {
      if (node !== fn && isFunction(node)) return;
      if (node.type === "ReturnStatement" && (node.argument as AnyNode | null)?.type === "ObjectExpression") objects.push(node.argument as AnyNode);
      childNodes(node).forEach(([, child]) => walk(child));
    };
    if ((fn.body as AnyNode).type === "ObjectExpression") objects.push(fn.body as AnyNode);
    else walk(fn.body as AnyNode);
    return objects.some((object) => (object.properties as AnyNode[]).some((property) => property.type === "ObjectProperty" && nameOf(property.key as AnyNode) === member && hasJsx(property.value as AnyNode)));
  }

  /**
   * True when a value is markup: JSX, a helper's use, a vnode the script holds, or a condition between them
   * (`person ? avatar(person) : projectIcon(id)`, which a slot draws and a prop could not take).
   */
  private holdsMarkup(node: AnyNode, context: Context): boolean {
    if (markupish(node) || this.isMacroUse(node, context) || this.holdsVnode(node, context)) return true;
    if (node.type === "ConditionalExpression") {
      const branches = [node.consequent as AnyNode, node.alternate as AnyNode];
      return branches.some((branch) => !isEmpty(branch)) && branches.every((branch) => isEmpty(branch) || this.holdsMarkup(branch, context));
    }
    if (node.type === "LogicalExpression" && node.operator === "&&") return this.holdsMarkup(node.right as AnyNode, context);
    return false;
  }

  /** `helper(…)` or `constant`, a module-level value holding JSX (and not a name a loop or helper redefines). */
  private isMacroUse(node: AnyNode, context: Context): boolean {
    const name = node.type === "CallExpression" && (node.callee as AnyNode).type === "Identifier" ? nameOf(node.callee as AnyNode) : node.type === "Identifier" ? nameOf(node) : null;
    return name !== null && this.macros.has(name) && !context.subst.has(name);
  }

  /** A module helper (or constant) holding JSX, drawn in place with its arguments. */
  private inline(use: AnyNode, context: Context, given?: string[]): TNode[] {
    const macro = this.macros.get(nameOf(use.type === "CallExpression" ? (use.callee as AnyNode) : use)) as Macro;
    const args = use.type === "CallExpression" ? (use.arguments as AnyNode[]) : [];
    // Drawn inside a list, the helper's own names would read the list's item where they share its name.
    const own = new Set([...macro.params, ...macro.locals.map((local) => ((local.id as AnyNode).type === "Identifier" ? nameOf(local.id as AnyNode) : ""))]);
    const taken = context.aliases;
    if (taken?.size && [macro.body, ...macro.locals.map((local) => local.init as AnyNode)].some((node) => node && this.reads(node, (name) => taken.has(name) && !own.has(name)))) {
      return fail("a JSX helper reads a name the list around it gives its items");
    }
    const value = (arg: AnyNode | undefined) => (arg ? (arg.type === "StringLiteral" || arg.type === "NumericLiteral" ? this.rewrite(arg, "template", context, true) : grouped(this.rewrite(arg, "template", context, true))) : "undefined");
    // The helper's own code sees module names, its parameters and its locals only. Markup handed in is drawn where the
    // helper draws its parameter, read in the caller's context: JSX, a list a helper draws (`projects.map(projectRow)`)
    // or a vnode the script holds (as a value, `{{ }}` would print it as JSON). A function that returns JSX (a render
    // prop, `(item) => <IconButton …/>`) is a value: the helper calls it, its JSX as h().
    const markup = (arg: AnyNode) => {
      if (isFunction(arg)) return false;
      const callee = arg.type === "CallExpression" ? (arg.callee as AnyNode) : null;
      const [callback] = (arg.arguments as AnyNode[] | undefined) ?? [];
      const mapsHelper = callee?.type === "MemberExpression" && !callee.computed && nameOf(callee.property as AnyNode) === "map" && callback?.type === "Identifier" && this.isMacroUse(callback, context);
      return hasJsx(arg) || mapsHelper || Boolean(this.holdsVnode(arg, context));
    };
    const subst = new Map<string, string>();
    const nodes = new Map<string, { node: AnyNode; context: Context }>();
    macro.params.forEach((param, index) => {
      // Drawn for each item of a list (`rows.map(taskRow)`): its parameters are the loop's own names.
      if (given) subst.set(param, given[index] ?? "undefined");
      else if (macro.rest && index === macro.params.length - 1) {
        if (args.slice(index).some(hasJsx)) fail("a JSX helper gathers markup in a rest parameter");
        subst.set(param, `[${args.slice(index).map((arg) => this.rewrite(arg, "template", context, true)).join(", ")}]`);
      } else if (args[index] && markup(args[index])) nodes.set(param, { node: args[index], context });
      else if (!args[index] && macro.defaults[index]) subst.set(param, grouped(this.rewrite(macro.defaults[index] as AnyNode, "template", { subst }, true)));
      else subst.set(param, value(args[index]));
    });
    for (const local of macro.locals) {
      if ((local.id as AnyNode).type !== "Identifier" || !local.init || hasJsx(local.init as AnyNode)) return fail("a JSX helper keeps JSX or a pattern in a variable");
      subst.set(nameOf(local.id as AnyNode), grouped(this.rewrite(local.init as AnyNode, "template", { subst, nodes }, true)));
    }
    return this.jsxValue(macro.body, { subst, nodes, aliases: context.aliases });
  }

  private children(nodes: AnyNode[], context: Context): TNode[] {
    const out: TNode[] = [];
    for (const child of nodes) {
      if (child.type === "JSXText") {
        const text = jsxText(child.value as string);
        if (text) out.push({ kind: "text", text: templateText(text) });
      } else if (child.type === "JSXExpressionContainer") {
        const expression = child.expression as AnyNode;
        if (expression.type === "JSXEmptyExpression") {
          for (const comment of (expression.innerComments as AnyNode[] | undefined) ?? []) out.push({ kind: "comment", text: commentText(comment.value as string) });
        } else if (expression.type === "StringLiteral") {
          out.push({ kind: "text", text: templateText(expression.value as string) });
        } else {
          out.push(...this.jsxValue(expression, (child.context as Context | undefined) ?? context));
        }
      } else if (child.type === "JSXElement" || child.type === "JSXFragment") {
        out.push(...this.jsxValue(child, context));
      } else {
        fail("the markup spreads children");
      }
    }
    return out;
  }

  private element(node: AnyNode, context: Context): TElement {
    const opening = node.openingElement as AnyNode;
    const nameNode = opening.name as AnyNode;
    if (nameNode.type !== "JSXIdentifier") return fail("the markup uses a namespaced or member tag");
    const tag = nameOf(nameNode);
    if (tag === this.fragment) {
      const attributes = opening.attributes as AnyNode[];
      const key = attributes.find((attribute) => attribute.type === "JSXAttribute" && nameOf(attribute.name as AnyNode) === "key");
      if (attributes.length > (key ? 1 : 0)) return fail("a Fragment takes more than a key");
      const keyValue = key ? (key.value as AnyNode).expression as AnyNode ?? (key.value as AnyNode) : null;
      return element("template", keyValue ? [keyValue.type === "StringLiteral" ? `key="${attributeText(keyValue.value as string)}"` : `:key="${this.attributeExpression(keyValue, context)}"`] : [], this.children(node.children as AnyNode[], context));
    }
    const isComponent = /^[A-Z]/.test(tag);
    const local = isComponent ? this.locals.get(tag) : undefined;
    if (isComponent && !local && !this.library.has(tag)) return fail(`<${tag}> is not a Zen component`);
    const api = isComponent && !local ? this.api.components[tag] : undefined;
    if (isComponent && !local && !api) return fail(`${tag} isn't in @zen-ds/vue yet`);
    const attrs: string[] = [];
    const slots: TNode[] = [];
    const before: string[] = [];
    const attributes = opening.attributes as AnyNode[];
    for (const attribute of attributes) {
      before.push(...this.commentTexts(attribute));
      // An attribute an expanded spread gave (`{...avatarOf(p)}`) reads in the helper's context.
      const own = (attribute.context as Context | undefined) ?? context;
      if (attribute.type === "JSXSpreadAttribute") {
        if (isComponent && this.spreadsChildren(attribute.argument as AnyNode)) return fail(`a spread gives <${tag}> its children, which Vue takes as a slot`);
        attrs.push(`v-bind="${this.attributeExpression(attribute.argument as AnyNode, own)}"`);
        continue;
      }
      if ((attribute.name as AnyNode).type !== "JSXIdentifier") return fail("the markup uses a namespaced attribute");
      const name = nameOf(attribute.name as AnyNode);
      const raw = attribute.value as AnyNode | null;
      const value = raw?.type === "JSXExpressionContainer" ? (raw.expression as AnyNode) : raw;
      const slotName = local ? local.slots.get(name) : api?.slots.includes(name) ? name : undefined;
      if (name === "key") attrs.push(value?.type === "StringLiteral" ? `key="${attributeText(value.value as string)}"` : `:key="${this.attributeExpression(value as AnyNode, own)}"`);
      else if (name === "ref" && local?.refKind && value?.type === "Identifier") {
        // React 19's ref prop on a component of the snippet's own: its `elementRef` sets the caller's ref.
        const type = local.refKind === "component" ? "ComponentPublicInstance" : this.refTypes.get(nameOf(value)) ?? "HTMLElement";
        if (local.refKind === "component") this.vueTypeImports.add("ComponentPublicInstance");
        const set = this.refs.get(nameOf(value)) === "object" ? this.objectRef(nameOf(value), local.refKind === "component") : `(element) => { ${nameOf(value)} = element as ${type} | null; }`;
        attrs.push(`:${kebab(ELEMENT_REF)}="${set}"`);
      } else if (name === "ref") attrs.push(this.refAttribute(value as AnyNode, tag, own));
      else if (/^on[A-Z]/.test(name)) attrs.push(this.event(name, value as AnyNode, tag, api, Boolean(local), own, changeIsInput(tag, attributes)));
      else if (value && slotName && (local || (value.type !== "StringLiteral" && this.holdsMarkup(value, own)))) {
        // A node prop → a slot of the same name (a component of the snippet's own takes all its markup props as slots).
        slots.push(...this.slot(slotName, value, own));
      } else if (value && slotName && this.readsNodeField(value)) {
        // Markup kept in data (`leading={row.leading}`, a field typed ReactNode): the slot draws whatever it holds.
        slots.push(element("template", [`#${slotName}`], [element("component", [`:is="() => ${this.attributeExpression(value, enterFunction(own))}"`])]));
      } else if (value && slotName && api && !api.props.includes(name)) {
        // A name Vue takes only as a slot (`trailing`, `meta`) given something other than plain JSX (a const, a helper's
        // result, `narrow ? undefined : trailing`): the slot draws it as data.
        slots.push(...this.slot(slotName, value, own, true));
      } else if (value && value.type !== "StringLiteral" && (hasJsx(value) || this.isMacroUse(value, own)) && !local) {
        // Markup in data (`columns`, `items`): Vue takes it as vnodes, h() calls in the expression.
        if (!api) return fail(`<${tag}> takes JSX in ${name}`);
        if (!api.props.includes(name)) return fail(`Vue's ${tag} has no ${name} slot yet`);
        attrs.push(this.attribute(name, value, tag, api, own));
      } else if (local) {
        // A prop of the snippet's own component: its name as React's, and a bare attribute is `true` (the component
        // declares its props by name, so Vue does not cast "" to a boolean).
        const vueName = kebab(name);
        if (!value || (value.type === "BooleanLiteral" && value.value === true)) attrs.push(`:${vueName}="true"`);
        else if (value.type === "StringLiteral") attrs.push(`${vueName}="${attributeText(value.value as string)}"`);
        else attrs.push(`:${vueName}="${this.attributeExpression(value, own)}"`);
      } else {
        attrs.push(this.attribute(name, value, tag, api, own));
      }
    }
    // A render prop given as content (`{(narrow) => …}`): `v-slot="narrow"`, its body drawn with the slot's names.
    const renderProp = local?.scoped?.has("default") ? this.renderProp(node) : null;
    if (renderProp) {
      const body = renderProp.body as AnyNode;
      if (body.type === "BlockStatement") return fail("a render prop runs code before its markup");
      const params = (renderProp.params as AnyNode[]).map((param) => this.source.slice(param.start as number, param.typeAnnotation ? ((param.typeAnnotation as AnyNode).start as number) : (param.end as number)).trim());
      const names = new Set((renderProp.params as AnyNode[]).flatMap((param) => patternNames(param)));
      const inner: Context = { ...context, subst: new Map([...context.subst].filter(([name]) => !names.has(name))), aliases: new Set([...(context.aliases ?? []), ...names]) };
      if (params.length) attrs.push(`v-slot="${params.length === 1 ? params[0] : `(${params.join(", ")})`}"`);
      const result = element(tag, attrs, [...slots, ...this.jsxValue(body, inner)]);
      result.before = before;
      return result;
    }
    const result = element(tag, attrs, [...slots, ...this.children(node.children as AnyNode[], context)]);
    result.before = before;
    return result;
  }

  /**
   * `ref={x}` → `ref="x"`. `ref={first ? x : undefined}` (one row of a list holds it) → a function ref that sets `x` for
   * that row only, as React's does.
   */
  private refAttribute(value: AnyNode, tag: string, context: Context): string {
    if (value.type === "Identifier" && this.refs.get(nameOf(value)) === "object") return `:ref="${this.objectRef(nameOf(value), /^[A-Z]/.test(tag))}"`;
    if (value.type === "MemberExpression") return `:ref="${this.objectRef(this.attributeExpression(value, enterFunction(context)), /^[A-Z]/.test(tag), "HTMLElement")}"`;
    if (isFunction(value)) return `:ref="${this.callbackRef(value, tag, "template", context, new Set(), true).replace(/"/g, "&quot;").replace(/\s*\n\s*/g, " ")}"`;
    // Inside a list, a ref by name would gather every row's element in an array: a function ref sets the one element.
    if (value.type === "Identifier" && !context.aliases?.size) return `ref="${nameOf(value)}"`;
    const name = nameOf(value.type === "Identifier" ? value : (value.consequent as AnyNode));
    const type = this.refs.get(name) === "component" ? "ComponentPublicInstance" : this.refTypes.get(name) ?? "HTMLElement";
    if (value.type === "Identifier") return `:ref="(element) => { ${name} = element as ${type} | null }"`;
    return `:ref="(element) => { if (${this.attributeExpression(value.test as AnyNode, context)}) ${name} = element as ${type} | null }"`;
  }

  /** The function ref that fills a `{ current }` ref with what the markup draws (a Zen component: its root element). */
  private objectRef(name: string, component: boolean, type = this.refTypes.get(name) ?? "HTMLElement"): string {
    if (component) this.vueTypeImports.add("ComponentPublicInstance");
    const value = component ? "(element as ComponentPublicInstance | null)?.$el ?? null" : `element as ${type} | null`;
    return `(element) => { ${name}.current = ${value}; }`;
  }

  /**
   * A callback ref (`ref={(button) => { refs.current[id] = button; }}`). Vue calls it with a Zen component's instance: the
   * code reads its root element (`$el`), which is what React's forwarded ref gives.
   */
  private callbackRef(value: AnyNode, tag: string, mode: Mode, context: Context, shadow: Set<string>, quote: boolean): string {
    const [param] = value.params as AnyNode[];
    if (!param) return this.rewrite(value, mode, context, quote, shadow);
    if (param.type !== "Identifier" || param.typeAnnotation) return fail("a callback ref takes a pattern or a type");
    const name = nameOf(param);
    const element = /^[A-Z]/.test(tag) ? `(${name} as ComponentPublicInstance | null)?.$el ?? null` : `${name} as ${ELEMENT_TYPES[tag] ?? "HTMLElement"} | null`;
    if (/^[A-Z]/.test(tag)) this.vueTypeImports.add("ComponentPublicInstance");
    const body = value.body as AnyNode;
    const subst = new Map(context.subst).set(name, `(${element})`);
    const inner = this.rewrite(body, mode, { ...context, subst }, quote, shadow);
    return `(${name}) => ${inner}`;
  }

  /**
   * A node prop as `<template #name>`; one drawn only on a condition (`a && <X/>`, `a ? <X/> : null`, `a ? null : <X/>`)
   * becomes a conditional slot. `data`: the value may be text or a vnode the code holds (dataValue).
   */
  private slot(name: string, value: AnyNode, context: Context, data = false): TNode[] {
    const draw = (node: AnyNode, own: Context) => (data ? this.dataValue(node, own) : this.jsxValue(node, own));
    if (value.type === "LogicalExpression" && value.operator === "&&") {
      return [element("template", [`v-if="${this.attributeExpression(value.left as AnyNode, context)}"`, `#${name}`], draw(value.right as AnyNode, guarded(context, this.provenPaths(value.left as AnyNode, true))))];
    }
    if (value.type === "ConditionalExpression" && isEmpty(value.alternate as AnyNode)) {
      return [element("template", [`v-if="${this.attributeExpression(value.test as AnyNode, context)}"`, `#${name}`], draw(value.consequent as AnyNode, guarded(context, this.provenPaths(value.test as AnyNode, true))))];
    }
    if (value.type === "ConditionalExpression" && isEmpty(value.consequent as AnyNode)) {
      return [element("template", [`v-if="!${grouped(this.attributeExpression(value.test as AnyNode, context))}"`, `#${name}`], draw(value.alternate as AnyNode, guarded(context, this.provenPaths(value.test as AnyNode, false))))];
    }
    return [element("template", [`#${name}`], draw(value, context))];
  }

  /**
   * A slot's content given as data (`trailing={row.trailing}`, `meta={badge(status)}`): markup and helpers are drawn as
   * in place; any other value through a function component, which draws text and a vnode alike (`{{ }}` would print a
   * vnode as JSON).
   */
  private dataValue(node: AnyNode, context: Context): TNode[] {
    if (node.type === "StringLiteral") return [{ kind: "text", text: templateText(node.value as string) }];
    const asComponent = () => [element("component", [`:is="() => ${this.attributeExpression(node, enterFunction(context))}"`])];
    // JSX the template cannot draw as such (`options.find(…)?.icon ?? <Icon/>`) is h() inside the function.
    if (hasJsx(node) && !markupish(node) && !this.isMacroUse(node, context)) return asComponent();
    const nodes = this.jsxValue(node, context);
    return nodes.length === 1 && nodes[0].kind === "text" && node.type !== "TemplateLiteral" ? asComponent() : nodes;
  }

  private attribute(name: string, value: AnyNode | null, tag: string, api: VueComponentApi | undefined, context: Context): string {
    // aria-*, data-*, className and style are attributes of the root in Vue too.
    const own = /^(aria|data)-/.test(name) || name === "className" || name === "style";
    if (api && api.react.includes(name) && !api.props.includes(name) && !own) fail(`Vue's ${tag} has no ${name} yet`);
    // A Zen prop is written kebab-case; anything else is an HTML attribute on the element (or a component's root).
    const vueName = api?.props.includes(name) && !own ? kebab(name) : DOM_ATTRIBUTES[name] ?? name;
    if (!value) return vueName;
    if (value.type === "StringLiteral") return `${vueName}="${attributeText(value.value as string)}"`;
    if (value.type === "BooleanLiteral" && value.value === true) return vueName;
    if (value.type === "TemplateLiteral" && !(value.expressions as AnyNode[]).length) return `${vueName}="${attributeText(((value.quasis as AnyNode[])[0].value as { cooked: string }).cooked)}"`;
    return `:${vueName}="${this.attributeExpression(value, context)}"`;
  }

  /** A listener's Vue event: the component's emit or prop (`valueChange`; any `onX` of a component of the snippet's own),
   *  else the DOM's event (`click`, `input` for React's onChange on a text box). */
  private eventName(name: string, tag: string, api: VueComponentApi | undefined, local: boolean, textBox: boolean): { event: string; component: boolean } {
    const event = lowerFirst(name.slice(2));
    if (local) return { event, component: true };
    const component = Boolean(api && (api.emits.includes(event) || api.props.includes(name)));
    if (api && api.react.includes(name) && !component) fail(`Vue's ${tag} has no ${name} yet`);
    return { event: component ? event : name === "onChange" && textBox ? "input" : DOM_EVENTS[name] ?? name.slice(2).toLowerCase(), component };
  }

  /**
   * A handler's code. A DOM event's parameter gets the DOM's type (on a Zen component, a listener its props do not declare
   * reads as any), and its `currentTarget` the element's type, which React's event types carry and the DOM's do not.
   */
  private handlerCode(name: string, value: AnyNode, tag: string, component: boolean, mode: Mode, context: Context, shadow: Set<string>, quote: boolean): string {
    let handler = this.rewrite(value, mode, context, quote, shadow);
    const [param] = (value.params as AnyNode[] | undefined) ?? [];
    if (value.type !== "ArrowFunctionExpression" || param?.type !== "Identifier") return handler;
    if (!param.typeAnnotation && !component) {
      const head = this.source.slice(value.start as number, (value.body as AnyNode).start as number);
      const at = (param.end as number) - (value.start as number);
      if (handler.startsWith(head) && !value.async) {
        const typed = `${head.slice(0, at)}: ${domEventType(name)}`;
        handler = `${head.trimStart().startsWith("(") ? typed : `(${typed})`}${head.slice(at)}${handler.slice(head.length)}`;
      }
    }
    const element = ELEMENT_TYPES[tag] ?? (/^[A-Z]/.test(tag) ? "HTMLElement" : "");
    const read = (property: string) => new RegExp(`\\b${nameOf(param)}\\.${property}\\b(?! as)`, "g");
    if (element) handler = handler.replace(read("currentTarget"), `(${nameOf(param)}.currentTarget as ${element})`);
    // React's focus events type `target` as the element and `relatedTarget` as an Element too.
    if (/^on(Focus|Blur)/.test(name)) {
      handler = handler.replace(read("target"), `(${nameOf(param)}.target as HTMLElement)`).replace(read("relatedTarget"), `(${nameOf(param)}.relatedTarget as Element | null)`);
    }
    // React's change events type `target` as the element too (`ChangeEvent<HTMLInputElement>`: `event.target.value`).
    if (/^on(Change|Input)$/.test(name) && element) handler = handler.replace(read("target"), `(${nameOf(param)}.target as ${element})`);
    return handler;
  }

  private event(name: string, value: AnyNode, tag: string, api: VueComponentApi | undefined, local: boolean, context: Context, textBox: boolean): string {
    const { event, component } = this.eventName(name, tag, api, local, textBox);
    const vueName = component ? kebab(event) : event;
    // A listener chosen by a condition (`scheduled ? undefined : (_, index) => go(index)`): `@x` would run the expression
    // as a statement, so it is bound as the listener prop itself (`:on-step-click`).
    if (!isFunction(value) && !["Identifier", "MemberExpression", "OptionalMemberExpression"].includes(value.type)) {
      return `:${component ? `on-${kebab(event)}` : `on${upperFirst(event)}`}="${this.attributeExpression(value, context)}"`;
    }
    // `() => doSomething()` is Vue's inline statement; a function with parameters or a body stays a function.
    if (value.type === "ArrowFunctionExpression" && !(value.params as AnyNode[]).length && (value.body as AnyNode).type !== "BlockStatement" && !isFunction(value.body as AnyNode)) {
      return `@${vueName}="${this.attributeExpression(value.body as AnyNode, enterFunction(context))}"`;
    }
    const handler = this.handlerCode(name, value, tag, component, "template", context, new Set(), true);
    // A generic component of the snippet's own takes its listeners as props (`:on-change`): an `@change` handler is typed
    // apart from the other props, where `T` is only its constraint (`string`, not the state's `LeaveStatus`).
    if (local && this.locals.get(tag)?.generic) return `:on-${kebab(event)}="${handler.replace(/"/g, "&quot;").replace(/\s*\n\s*/g, " ")}"`;
    return `@${vueName}="${handler.replace(/"/g, "&quot;").replace(/\s*\n\s*/g, " ")}"`;
  }
}
