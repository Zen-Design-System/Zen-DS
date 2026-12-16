import type { PageChild, PageNode, PageTree, PageValue } from "../render/renderPage";

/*
 * What the Prototype tab, the canvas connections (ProtoLinks) and Play read from a builder page's tree: its frames, the
 * events a layer takes (its triggers) and the actions written on them (`proto.*(…)` props), in design words (Figma's
 * "On click", "Navigate to"). Pure: no React, no store, no API data (the triggers a component takes are in
 * protoTriggers.ts), so protoModel.selftest.mjs runs it in Node.
 *
 * A choice control (BottomNavigation, Tabs, Segmented, ChipGroup, Sidebar, Menu…) hands the chosen item to its trigger;
 * its action can lead each item somewhere else: `onValueChange={proto.navigate({ home: "screen-1", files: "screen-2" })}`
 * (an item without an entry goes nowhere; runtime.tsx protoHandler picks the entry by the value or the item's id).
 *
 * Option C (user, 2026-10-23: links between components are prototype actions, no variables): Navigate to also takes a
 * Screen's state ("orders:filtered", each state a frame as in Figma); an Overlay at Position Manual opens next to the
 * layer that opens it (Figma's Manual, relative to the trigger); and two actions Figma has no word for run live in Play:
 * Filter table (a Chip, a Search or a choice control filters the rows of the Screen's Table) and Change step (Next or
 * Previous on the Screen's Stepper).
 */

export type ProtoAction = "none" | "navigate" | "open" | "close" | "back" | "toast" | "link" | "filter" | "step" | "set" | "if";
export const ACTIONS: ReadonlyArray<{ value: ProtoAction; label: string }> = [
  { value: "none", label: "None" },
  { value: "navigate", label: "Navigate to" },
  { value: "open", label: "Open overlay" },
  { value: "close", label: "Close overlay" },
  { value: "back", label: "Back" },
  { value: "toast", label: "Show toast" },
  { value: "link", label: "Open link" },
  { value: "filter", label: "Filter table" },
  { value: "step", label: "Change step" },
  // Prototype variables (W-52 B2, docs/research/studio-prototype-variables-2026-10-31.md §3.2).
  { value: "set", label: "Set variable" },
  { value: "if", label: "Conditional" },
];

/** Figma's trigger names where a prop has one; else the prop in words ("onRowClick" → "On row click"). A phone or tablet
 *  screen is tapped. */
const TRIGGER_WORDS: Record<string, string> = {
  onClick: "On click",
  onDelay: "After delay",
  whileHovering: "While hovering",
  onValueChange: "On change",
  onCheckedChange: "On toggle",
  onOpenChange: "On open or close",
  onSelect: "On select",
  onSubmit: "On submit",
  onClose: "On close",
  onDismiss: "On dismiss",
  onBack: "On back",
};
export function triggerLabel(trigger: string, touch = false): string {
  if (trigger === "onClick" && touch) return "On tap";
  if (TRIGGER_WORDS[trigger]) return TRIGGER_WORDS[trigger];
  const words = trigger.replace(/^on/, "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return `On ${words}`;
}

/** Pseudo triggers the Studio adds (Figma's): After delay on a Screen (Play runs it once the screen shows; `delay` in
 *  the action's options, ms) and While hovering on a layer that takes the pointer (Play opens the overlay while the
 *  pointer is over it). renderPage keeps both off the components. */
export const DELAY_TRIGGER = "onDelay";
export const HOVER_TRIGGER = "whileHovering";
/** The actions a trigger offers: While hovering shows an overlay for as long as the pointer stays. */
export const actionsFor = (trigger: string) => (trigger === HOVER_TRIGGER ? ACTIONS.filter((entry) => entry.value === "none" || entry.value === "open") : ACTIONS);

/** Figma's animations between frames: the next one fades in (Dissolve), its layers named as the current one's move from
 *  where they were and the rest fade (Smart animate, W-51b: playSmart.ts), it moves in over the current one (Move in),
 *  pushes it out (Push) or slides in while the current one shifts a little (Slide in). Back plays the way in backwards.
 *  No animation written = Dissolve (Play's look before animations could be picked). */
export type ProtoAnimation = "instant" | "dissolve" | "smart" | "move" | "push" | "slide";
export const ANIMATIONS: ReadonlyArray<{ value: ProtoAnimation; label: string }> = [
  { value: "instant", label: "Instant" },
  { value: "dissolve", label: "Dissolve" },
  { value: "smart", label: "Smart animate" },
  { value: "move", label: "Move in" },
  { value: "push", label: "Push" },
  { value: "slide", label: "Slide in" },
];
export const DEFAULT_ANIMATION: ProtoAnimation = "dissolve";
/** Which way it moves (Figma's arrows); the next frame comes from the other side. */
export type ProtoDirection = "left" | "right" | "up" | "down";
export const DIRECTIONS: ReadonlyArray<ProtoDirection> = ["left", "right", "up", "down"];
export const DEFAULT_DIRECTION: ProtoDirection = "left";
/** Motion/Duration tokens (tokens/source/motion.json). */
export type ProtoDuration = "fast" | "base" | "slow";
export const DURATIONS: ReadonlyArray<ProtoDuration> = ["fast", "base", "slow"];
export const DEFAULT_DURATION: ProtoDuration = "base";
/** Motion/Ease tokens (tokens/source/motion.json): Play's curve, Emphasized unless one is picked (W-51a). Spring (user
 *  2026-12-16) overshoots ~3%: a selection mark that travels or a pressed control coming back, as the components do. */
export type ProtoEasing = "standard" | "emphasized" | "exit" | "spring" | "linear";
export const EASINGS: ReadonlyArray<ProtoEasing> = ["standard", "emphasized", "exit", "spring", "linear"];
export const DEFAULT_EASING: ProtoEasing = "emphasized";
export const DEFAULT_DELAY = 800;
/** An action's options: its animation, and (After delay) how long the screen shows first. */
export type ProtoOptions = { animation?: ProtoAnimation; direction?: ProtoDirection; duration?: ProtoDuration; easing?: ProtoEasing; delay?: number };
export const moves = (animation: ProtoAnimation | undefined) => animation === "move" || animation === "push" || animation === "slide";

/** Where an action keeps its options: after its target (navigate, open, toast, link, step), else first (close, back). A
 *  filter has none: its one argument is the filter. */
const optionsAt = (action: string) => (action === "close" || action === "back" ? 0 : action === "filter" ? -1 : 1);
/** An action's options (only the known ones, valid values). */
export function optionsOf(action: string, args: readonly unknown[]): ProtoOptions {
  const raw = args[optionsAt(action)];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const value = raw as Record<string, unknown>;
  const out: ProtoOptions = {};
  if (ANIMATIONS.some((entry) => entry.value === value.animation)) out.animation = value.animation as ProtoAnimation;
  if (DIRECTIONS.includes(value.direction as ProtoDirection)) out.direction = value.direction as ProtoDirection;
  if (DURATIONS.includes(value.duration as ProtoDuration)) out.duration = value.duration as ProtoDuration;
  if (EASINGS.includes(value.easing as ProtoEasing)) out.easing = value.easing as ProtoEasing;
  if (typeof value.delay === "number" && Number.isFinite(value.delay) && value.delay >= 0) out.delay = value.delay;
  return out;
}

/** The options as written: defaults left out (Dissolve, left, base, Emphasized); direction only for an animation that
 *  moves, duration and easing only for one that animates. */
function writtenOptions(options: ProtoOptions | undefined): ProtoOptions | null {
  if (!options) return null;
  const out: ProtoOptions = {};
  if (options.animation && options.animation !== DEFAULT_ANIMATION) out.animation = options.animation;
  if (moves(options.animation) && options.direction && options.direction !== DEFAULT_DIRECTION) out.direction = options.direction;
  if (options.animation !== "instant" && options.duration && options.duration !== DEFAULT_DURATION) out.duration = options.duration;
  if (options.animation !== "instant" && options.easing && options.easing !== DEFAULT_EASING) out.easing = options.easing;
  if (options.delay !== undefined) out.delay = options.delay;
  return Object.keys(out).length ? out : null;
}

const IDENT = /^[A-Za-z_$][\w$]*$/;
const keyCode = (key: string) => (IDENT.test(key) ? key : JSON.stringify(key));
const objectCode = (value: Record<string, unknown>) => {
  const entries = Object.entries(value).filter((entry) => entry[1] !== undefined);
  return `{${entries.length ? ` ${entries.map(([key, field]) => `${keyCode(key)}: ${JSON.stringify(field)}`).join(", ")} ` : ""}}`;
};

/** `proto.<action>(target?, options?)`: a target per item as `{ item: target }`; a toast's title as `{ title }`; a
 *  filter as `{ column, value, match, table }` (filterCode); a step as "next" or "previous" (stepCode). */
export function protoActionCode(action: Exclude<ProtoAction, "none">, target?: string | Record<string, string | undefined>, options?: ProtoOptions): string {
  if (action === "filter") return filterCode(typeof target === "object" ? target : {});
  if (action === "step") return typeof target === "object" ? stepCode(target.to === "previous" ? "previous" : "next", target.stepper) : stepCode(target === "previous" ? "previous" : "next");
  const extra = writtenOptions(options);
  const args: string[] = [];
  if (action === "toast") args.push(objectCode({ title: typeof target === "string" ? target : "" }));
  else if (action === "navigate" || action === "open" || action === "link") args.push(typeof target === "object" ? objectCode(target) : JSON.stringify(target ?? ""));
  if (extra) args.push(objectCode(extra));
  return `proto.${action}(${args.join(", ")})`;
}

/* ── Option C: a Screen's states as targets, Filter table, Change step ─────────────────────────────────────────────── */

/** A Navigate to target: a Screen's id, or "<id>:<state>" for one of its states (Figma: every frame is a target). */
export function screenTargetOf(target: string): { id: string; state?: string } {
  const at = target.indexOf(":");
  return at < 0 ? { id: target } : { id: target.slice(0, at), state: target.slice(at + 1) || undefined };
}

/** How a filter compares: the cell is the value (a chip, a chosen item), or holds it (what is typed in a Search). */
export type FilterMatch = "is" | "contains";
/** A Filter table action: the column it reads (none: every field of the row), the value (none: what the trigger hands
 *  over, as a Search's text or a choice control's item), how it compares, and the Table by its layer name (none: the
 *  Screen's first Table). */
export type ProtoFilter = { column?: string; value?: string; match?: FilterMatch; table?: string };

/** `proto.filter({ … })`, its fields in a fixed order, empty and default ones left out. */
export function filterCode(filter: ProtoFilter | Record<string, string | undefined>): string {
  const given = filter as Record<string, string | undefined>;
  const fields: Record<string, string | undefined> = {};
  for (const key of ["column", "value", "match", "table"]) if (given[key]) fields[key] = given[key];
  if (fields.match === "is") delete fields.match;
  return `proto.filter(${objectCode(fields)})`;
}

/** A filter action's filter (its known fields, valid values). */
export function filterOf(args: readonly unknown[]): ProtoFilter {
  const raw = args[0];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const value = raw as Record<string, unknown>;
  const text = (field: unknown) => (typeof field === "string" && field ? field : typeof field === "number" ? String(field) : undefined);
  const out: ProtoFilter = {};
  if (text(value.column)) out.column = text(value.column);
  if (text(value.value) !== undefined) out.value = text(value.value);
  if (value.match === "contains") out.match = "contains";
  if (text(value.table)) out.table = text(value.table);
  return out;
}

/** The words of a cell: a text or number, a list's items, an object's label / name / title / value; else none. */
export function cellText(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(cellText).filter(Boolean).join(" ");
  if (value && typeof value === "object") {
    const item = value as Record<string, unknown>;
    return [item.label, item.name, item.title, item.value].map(cellText).find(Boolean) ?? "";
  }
  return "";
}

/** What a trigger hands over as filter values: a text or number, each item of a list, an item's id / value and label. A
 *  DOM or React event (a press) hands over nothing. */
export function filterValuesOf(choice: unknown): string[] {
  if (typeof choice === "string" || typeof choice === "number") return [String(choice)];
  if (Array.isArray(choice)) return choice.flatMap(filterValuesOf);
  if (choice && typeof choice === "object" && !("nativeEvent" in choice) && !("target" in choice)) {
    const item = choice as Record<string, unknown>;
    return [item.id, item.value, item.label].filter((field): field is string | number => typeof field === "string" || typeof field === "number").map(String);
  }
  return [];
}

/** A Table's columns as items (its id, its header's words). */
export function columnsOf(table: PageNode): ChoiceItem[] {
  const list = table.props.columns;
  if (list?.kind !== "array") return [];
  return list.items.flatMap((entry) => {
    if (entry.kind !== "object") return [];
    const id = fieldText(entry.fields.id);
    return id ? [{ value: id, label: fieldText(entry.fields.header) ?? id }] : [];
  });
}

/** The rows a filter keeps: the ones whose cell in `fields` (the column's field and its caption; none: every field) is
 *  one of `values` (`is`) or holds one (`contains`), ignoring case. No value: every row. */
export function filterRows<T>(rows: readonly T[], values: readonly string[], match: FilterMatch = "is", fields?: readonly string[]): T[] {
  const wanted = values.map((value) => value.trim().toLowerCase()).filter(Boolean);
  if (!wanted.length) return [...rows];
  return rows.filter((row) => {
    if (!row || typeof row !== "object") return false;
    const record = row as Record<string, unknown>;
    const texts = (fields ?? Object.keys(record)).map((field) => cellText(record[field]).toLowerCase()).filter(Boolean);
    return texts.some((text) => wanted.some((value) => (match === "contains" ? text.includes(value) : text === value)));
  });
}

/** Which way Change step goes. */
export type ProtoStep = "next" | "previous";
/** `proto.step("next")`, with the Stepper's layer name when it is not the Screen's first. */
export const stepCode = (to: ProtoStep, stepper?: string) => `proto.step(${JSON.stringify(to)}${stepper ? `, ${objectCode({ stepper })}` : ""})`;
/** A step action's way and Stepper. */
export function stepOf(args: readonly unknown[]): { to: ProtoStep; stepper?: string } {
  const [to, options] = args;
  const stepper = options && typeof options === "object" && !Array.isArray(options) ? (options as { stepper?: unknown }).stepper : undefined;
  return { to: to === "previous" ? "previous" : "next", ...(typeof stepper === "string" && stepper ? { stepper } : {}) };
}
/** The step after `current` on a Stepper of `count` steps (it stays on the first or the last). */
export const steppedIndex = (current: number, to: ProtoStep, count: number) => Math.max(0, Math.min(Math.max(0, count - 1), current + (to === "next" ? 1 : -1)));

/** A layer's name for an action that names it: its layer name, else its accessible name. */
export const layerNameOf = (node: PageNode): string | undefined => {
  const name = literalOf(node, "data-name") ?? literalOf(node, "aria-label");
  return typeof name === "string" && name ? name : undefined;
};

/** The words a trigger's layer reads as (an action object's label, the layer's own name, its label prop, else its text):
 *  what Open overlay and Navigate to match a frame's name by (walk 2026-10-29 W-57). */
export function layerWordsOf(node: PageNode, trigger: string): string {
  const field = fieldTrigger(trigger);
  const object = field ? node.props[field.prop] : undefined;
  if (object?.kind === "object") {
    const label = object.fields.label;
    return label?.kind === "literal" && typeof label.value === "string" ? label.value : "";
  }
  const own = layerNameOf(node) ?? ["label", "title"].map((prop) => literalOf(node, prop)).find((value) => typeof value === "string" && value);
  if (typeof own === "string") return own;
  const words: string[] = [];
  const walk = (children: PageChild[]) => children.forEach((child) => { if (child.kind === "text") words.push(child.value); else if (child.kind === "element") walk(child.children); });
  walk(node.children);
  return words.join(" ").replace(/\s+/g, " ").trim();
}

/** A name as words to compare: lower case, marks dropped, runs of anything else as one dash ("Đặt lịch" → "dat-lich"). */
const nameKey = (value: string) => value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** The frame whose title or id reads as `words`: the same words first, else one that starts with them ("Date" → "Date
 *  placed") or that they start with; undefined when none does. */
export function frameNamed(frames: readonly ProtoFrame[], words: string): string | undefined {
  const key = nameKey(words);
  if (!key) return undefined;
  const keys = frames.map((frame) => ({ id: frame.id, names: [nameKey(frame.title), nameKey(frame.id)].filter(Boolean) }));
  return (keys.find((frame) => frame.names.includes(key))
    ?? keys.find((frame) => frame.names.some((name) => name.startsWith(`${key}-`) || key.startsWith(`${name}-`))))?.id;
}

/** The `component` layers inside `root` (a Screen), in reading order. */
export function layersIn(root: PageNode, component: string): PageNode[] {
  const out: PageNode[] = [];
  const visit = (node: PageNode) => {
    if (node !== root && node.name === component) out.push(node);
    const values: PageValue[] = Object.values(node.props);
    while (values.length) {
      const value = values.shift()!;
      if (value.kind === "element") visit(value.node);
      else if (value.kind === "fragment") for (const child of value.children) { if (child.kind === "element") visit(child); else if (child.kind === "map") visit(child.node); }
      else if (value.kind === "array") values.push(...value.items);
      else if (value.kind === "object") values.push(...Object.values(value.fields));
    }
    for (const child of node.children) {
      if (child.kind === "element") visit(child);
      else if (child.kind === "map") visit(child.node);
    }
  };
  visit(root);
  return out;
}

/** The layer a Filter table or Change step drives on `screen`: the one named `name`, else the first. */
export const targetLayerOf = (screen: PageNode | null | undefined, component: string, name?: string): PageNode | null => {
  const layers = screen ? layersIn(screen, component) : [];
  return (name ? layers.find((node) => layerNameOf(node) === name) : undefined) ?? layers[0] ?? null;
};

/** A Stepper's number of steps (its `steps`, else its step children) and where it starts (`current`, else `defaultCurrent`). */
export function stepperOf(node: PageNode): { count: number; start: number } {
  const steps = node.props.steps;
  const count = steps?.kind === "array" ? steps.items.length : steps?.kind === "literal" && Array.isArray(steps.value) ? steps.value.length : node.children.filter((child) => child.kind === "element").length;
  const start = literalOf(node, "current") ?? literalOf(node, "defaultCurrent");
  return { count, start: typeof start === "number" ? start : 0 };
}

/** Several actions (`proto.run`, W-52 B): the Prototype tab lists them one by one (stepsOf), so as one action it is none. */
const CODE_ACTIONS = new Set(["run"]);
/** A prop's value as a prototype action, or null (unset, or code of its own). */
export const protoOf = (value: PageValue | undefined): { action: ProtoAction; args: unknown[] } | null => (value?.kind === "proto" && !CODE_ACTIONS.has(value.action) ? { action: value.action as ProtoAction, args: value.args } : null);
/** A trigger's actions in order: the ones `proto.run(…)` holds, else the one action (none when unset). */
export const stepsOf = (value: PageValue | undefined): PageValue[] => (value?.kind === "proto" && value.action === "run" ? value.args.filter((arg): arg is PageValue => Boolean(arg) && typeof arg === "object" && (arg as { kind?: unknown }).kind === "proto") : value ? [value] : []);
/** The actions a Conditional or several actions hold (`proto.if`, `proto.run`), as prop values. */
const nestedActions = (value: PageValue): PageValue[] => (value.kind === "proto" && (value.action === "if" || value.action === "run") ? value.args.filter((arg): arg is PageValue => Boolean(arg) && typeof arg === "object" && (arg as { kind?: unknown }).kind === "proto") : []);

/*
 * An action object's own trigger (walk 2026-10-29 W-36/W-41): a Dialog's primaryAction, a TopNavigation's leading Back
 * are objects `{ label, onClick }`, and their buttons are parts, not layers. Each is a trigger of the layer that holds it,
 * "<prop>.onClick", written in place with op setField, as Figma prototypes the button inside an instance.
 */
export const ACTION_FIELD = "onClick";
/** The prop and field a "<prop>.onClick" trigger names; null for a plain trigger prop. */
export const fieldTrigger = (trigger: string): { prop: string; field: string } | null => {
  const at = trigger.indexOf(".");
  return at > 0 ? { prop: trigger.slice(0, at), field: trigger.slice(at + 1) } : null;
};
/** What a trigger holds on the layer: the prop, or the field of an action object. */
export function triggerValue(node: PageNode, trigger: string): PageValue | undefined {
  const field = fieldTrigger(trigger);
  if (!field) return node.props[trigger];
  const value = node.props[field.prop];
  return value?.kind === "object" ? value.fields[field.field] : undefined;
}
const ACTION_PROP = /^(leading|action)$|Action$/;
/** The action objects written on the layer (one object with an onClick, or an action prop with a label): one trigger each. */
export function actionTriggersOf(node: PageNode): string[] {
  return Object.entries(node.props)
    .filter(([prop, value]) => value.kind === "object" && (ACTION_FIELD in value.fields || (ACTION_PROP.test(prop) && "label" in value.fields)))
    .map(([prop]) => `${prop}.${ACTION_FIELD}`);
}
const ACTION_WORDS: Record<string, string> = { primaryAction: "Primary button", secondaryAction: "Secondary button", tertiaryAction: "Third button", leading: "Leading button", action: "Action button", searchAction: "Search button", subAction: "Corner button", largeTitleAction: "Title button" };
/** An action object's trigger in words, with its button's label ("Primary button · Confirm"); null for a plain trigger. */
export function actionTriggerLabel(node: PageNode, trigger: string): string | null {
  const field = fieldTrigger(trigger);
  if (!field) return null;
  const value = node.props[field.prop];
  const label = value?.kind === "object" && value.fields.label?.kind === "literal" && typeof value.fields.label.value === "string" ? value.fields.label.value : "";
  const words = ACTION_WORDS[field.prop] ?? `${field.prop.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (first) => first.toUpperCase())} button`;
  return label ? `${words} · ${label}` : words;
}

/** The trigger a drag from the layer's ⊕ writes: the one already leading to a frame, else (a choice control) the one
 *  that hands over the chosen item, else On click, else the first. */
export function connectTrigger(node: PageNode, triggers: string[]): string | null {
  // While hovering is never the ⊕'s: it shows an overlay only while the pointer stays.
  const leading = triggers.find((trigger) => {
    const proto = trigger === HOVER_TRIGGER ? null : protoOf(triggerValue(node, trigger));
    return proto && (proto.action === "navigate" || proto.action === "open");
  });
  if (leading) return leading;
  const item = choiceItemsOf(node).length ? ITEM_TRIGGER_ORDER.find((trigger) => triggers.includes(trigger)) : undefined;
  // No click of its own (a Dialog, a TopNavigation): its first button's (primary, leading) before its other events.
  return item ?? (triggers.includes("onClick") ? "onClick" : triggers.find((trigger) => fieldTrigger(trigger)) ?? triggers.find((trigger) => trigger !== HOVER_TRIGGER) ?? null);
}

/** The Board's frame node a canvas frame id names ("screen:<id>[:<state>]", "overlay:<id>"), or null. */
export function frameNodeOf(tree: PageTree | null, frameId: string | null | undefined): PageNode | null {
  if (!frameId) return null;
  const [kind, id, state] = frameId.split(":");
  return (tree?.board?.children ?? []).find((child): child is PageNode => child.kind === "element" && child.name === (kind === "overlay" ? "Overlay" : "Screen") && literalOf(child, "id") === id && (kind === "overlay" || literalOf(child, "state") === (state || undefined))) ?? null;
}

/** Triggers that hand their handler the chosen item (its value, or the item with its id), most specific first. */
const ITEM_TRIGGER_ORDER = ["onValueChange", "onSelect", "onItemClick", "onNavigate", "onChange"];
const ITEM_TRIGGERS: ReadonlySet<string> = new Set(ITEM_TRIGGER_ORDER);

/** One item of a choice control: the value its trigger reports, and the label the designer reads. */
export type ChoiceItem = { value: string; label: string };

const fieldText = (value: PageValue | undefined) => (value?.kind === "literal" && (typeof value.value === "string" || typeof value.value === "number") ? String(value.value) : undefined);
const literalText = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value) : undefined);

/** An item's value and label from its fields (`id` / `value` / `key`, `label` / `title` / `name`). */
function itemOf(read: (field: string) => string | undefined, text?: string): ChoiceItem | null {
  const value = read("id") ?? read("value") ?? read("key");
  const label = read("label") ?? read("title") ?? read("name") ?? text ?? value;
  return value !== undefined && label !== undefined ? { value, label } : null;
}

/** A choice control's items: its `items` / `options` list (objects or plain values), else its children that name an
 *  id (SidebarMenuItem, TabItem, MenuItem…). Empty for any other layer. */
export function choiceItemsOf(node: PageNode): ChoiceItem[] {
  for (const prop of ["items", "options"]) {
    const list = node.props[prop];
    if (list?.kind === "array") {
      const items = list.items.map((entry) => (entry.kind === "object" ? itemOf((field) => fieldText(entry.fields[field])) : entry.kind === "element" ? itemOf((field) => fieldText(entry.node.props[field])) : entry.kind === "literal" && literalText(entry.value) !== undefined ? { value: literalText(entry.value)!, label: literalText(entry.value)! } : null));
      if (items.length && items.every(Boolean)) return items as ChoiceItem[];
    }
    if (list?.kind === "literal" && Array.isArray(list.value)) {
      const items = list.value.map((entry) => (entry && typeof entry === "object" ? itemOf((field) => literalText((entry as Record<string, unknown>)[field])) : literalText(entry) !== undefined ? { value: literalText(entry)!, label: literalText(entry)! } : null));
      if (items.length && items.every(Boolean)) return items as ChoiceItem[];
    }
  }
  const children = node.children.filter((child): child is PageNode => child.kind === "element");
  const items = children.map((child) => {
    const text = child.children.map((part) => (part.kind === "text" ? part.value : "")).join("").trim() || undefined;
    return itemOf((field) => fieldText(child.props[field]), text);
  });
  return items.length >= 2 && items.every(Boolean) ? items as ChoiceItem[] : [];
}

/** Does `trigger` hand over the chosen item of this layer (so its action can lead each item elsewhere)? */
export const isItemTrigger = (node: PageNode, trigger: string) => ITEM_TRIGGERS.has(trigger) && choiceItemsOf(node).length > 0;

/** An action's per-item targets: a `{ item: target }` argument as a map, a single target as the same target for every
 *  item; null when it names none. */
export function targetsByItem(arg: unknown, items: ChoiceItem[]): Record<string, string> | null {
  if (typeof arg === "string") return Object.fromEntries(items.map((item) => [item.value, arg]));
  if (arg && typeof arg === "object" && !Array.isArray(arg)) return Object.fromEntries(Object.entries(arg as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  return null;
}

/** `proto.navigate({ home: "screen-1", … })`: an action leading each item to its own target (items without one left out). */
export function itemActionCode(action: "navigate" | "open", targets: Record<string, string | undefined>, options?: ProtoOptions): string {
  return protoActionCode(action, targets, options);
}

/** The node at `loc` (props, children, list rows and element-valued props included). */
export function findNode(tree: PageTree | null, loc: string): PageNode | null {
  const stack: PageNode[] = tree?.board ? [tree.board] : [];
  while (stack.length) {
    const node = stack.pop()!;
    if (node.loc === loc) return node;
    for (const child of node.children) {
      if (child.kind === "element") stack.push(child);
      else if (child.kind === "map") stack.push(child.node);
    }
    const values: PageValue[] = Object.values(node.props);
    while (values.length) {
      const value = values.pop()!;
      if (value.kind === "element") stack.push(value.node);
      else if (value.kind === "fragment") for (const child of value.children) { if (child.kind === "element") stack.push(child); else if (child.kind === "map") stack.push(child.node); }
      else if (value.kind === "array") values.push(...value.items);
      else if (value.kind === "object") values.push(...Object.values(value.fields));
    }
  }
  return null;
}

/** The layer that holds the one at `loc` (as a child or in a prop's value), or null. */
export function parentOf(tree: PageTree | null, loc: string): PageNode | null {
  const stack: PageNode[] = tree?.board ? [tree.board] : [];
  while (stack.length) {
    const node = stack.pop()!;
    const inner: PageNode[] = [];
    for (const child of node.children) {
      if (child.kind === "element") inner.push(child);
      else if (child.kind === "map") inner.push(child.node);
    }
    const values: PageValue[] = Object.values(node.props);
    while (values.length) {
      const value = values.pop()!;
      if (value.kind === "element") inner.push(value.node);
      else if (value.kind === "fragment") for (const child of value.children) { if (child.kind === "element") inner.push(child); else if (child.kind === "map") inner.push(child.node); }
      else if (value.kind === "array") values.push(...value.items);
      else if (value.kind === "object") values.push(...Object.values(value.fields));
    }
    if (inner.some((child) => child.loc === loc)) return node;
    stack.push(...inner);
  }
  return null;
}

/** A layer that is one item of a choice control (a SidebarMenuItem in its Sidebar, an item element in a list): that
 *  control and the item's value. */
export function itemOwnerOf(tree: PageTree | null, node: PageNode): { owner: PageNode; item: string } | null {
  const owner = parentOf(tree, node.loc);
  const value = literalOf(node, "id") ?? literalOf(node, "value");
  if (!owner || (typeof value !== "string" && typeof value !== "number")) return null;
  return choiceItemsOf(owner).some((item) => item.value === String(value)) ? { owner, item: String(value) } : null;
}

export const literalOf = (node: PageNode, prop: string) => { const value = node.props[prop]; return value?.kind === "literal" ? value.value : undefined; };

/** What an Overlay is called: its layer's title (a Dialog's), else the first text it shows (a Card's "Tip"); null when it
 *  shows none (named by its id then). */
export function overlayTitleOf(node: PageNode): string | null {
  const inner = node.children.find((child): child is PageNode => child.kind === "element");
  if (!inner) return null;
  const title = literalOf(inner, "title") ?? literalOf(inner, "aria-label");
  if (typeof title === "string" && title.trim()) return title.trim();
  const stack: PageNode[] = [inner];
  while (stack.length) {
    const at = stack.shift()!;
    const text = at.children.find((child) => child.kind === "text" && child.value.trim());
    if (text && text.kind === "text") return text.value.trim();
    stack.push(...at.children.filter((child): child is PageNode => child.kind === "element"));
  }
  return null;
}

/** One of the Board's frames: a Screen (a state of it, with `state`) or an Overlay. `frameId` is its canvas frame
 *  ("screen:<id>[:<state>]", "overlay:<id>"); `title` what the designer reads (an Overlay: its overlay's title). */
export type ProtoFrame = { kind: "screen" | "overlay"; id: string; state?: string; title: string; device: string; frameId: string };

export function framesOf(tree: PageTree | null): ProtoFrame[] {
  // A Section (F4) and a Slice are areas of the board, a Layer a layer on the canvas: not frames the prototype goes to.
  return (tree?.board?.children ?? []).filter((child): child is PageNode => child.kind === "element" && (child.name === "Screen" || child.name === "Overlay")).map((node) => {
    const id = String(literalOf(node, "id") ?? "");
    if (node.name === "Overlay") return { kind: "overlay" as const, id, title: overlayTitleOf(node) ?? id, device: "desktop", frameId: `overlay:${id}` };
    const state = literalOf(node, "state");
    return {
      kind: "screen" as const,
      id,
      state: typeof state === "string" ? state : undefined,
      title: String(literalOf(node, "title") ?? id),
      device: String(literalOf(node, "device") ?? "desktop"),
      frameId: `screen:${id}${typeof state === "string" ? `:${state}` : ""}`,
    };
  });
}

/** A canvas frame id as the target an action names: a Screen's id ("<id>:<state>" for one of its states, its own frame
 *  as in Figma) or an Overlay's. */
export function targetOfFrame(frameId: string): { action: "navigate" | "open"; target: string } | null {
  const [kind, id, state] = frameId.split(":");
  if (!id) return null;
  if (kind === "screen") return { action: "navigate", target: state ? `${id}:${state}` : id };
  if (kind === "overlay") return { action: "open", target: id };
  return null;
}

/** Play's start for an Overlay presented as a frame ("overlay:<id>"; a Screen's start is its id). */
export const OVERLAY_START = "overlay:";

/** Where Figma's Present starts from a selected frame: a Screen ("screen:<id>[:<state>]") at that Screen, in that state
 *  ("<id>:<state>", as Navigate to names it), an Overlay ("overlay:<id>") as itself; anything else (a Section, nothing)
 *  at the first Screen (null). */
export function playStartOf(frameId: string | null | undefined): string | null {
  const [kind, id, state] = frameId?.split(":") ?? [];
  if (!id) return null;
  return kind === "screen" ? (state ? `${id}:${state}` : id) : kind === "overlay" ? `${OVERLAY_START}${id}` : null;
}

/** Every navigate / open action of the page: the layer's loc, its trigger, and the frame it leads to. `own`: the action is
 *  the trigger prop itself (a drag on its arrow can change it); else it sits inside the prop's value (a Dialog's
 *  primaryAction), changed in the code or by the Prototype tab of the layer that holds it. `item`: the choice item that
 *  leads there (an action with one target per item). */
export type ProtoLink = { loc: string; trigger: string; action: "navigate" | "open"; target: string; frameId: string; own: boolean; item?: string };
export const linksOf = (tree: PageTree | null): ProtoLink[] => (tree?.board ? linksIn(tree.board) : []);

/** The Screen that opens the Overlay `overlay` (where Present shows it as Figma presents a frame: over the frame its
 *  trigger is on): the first in the Board, a default state before the others, with a layer (or its own After delay)
 *  that opens it. Null when no Screen does. */
export function openerOf(tree: PageTree | null, overlay: string): string | null {
  const screens = (tree?.board?.children ?? []).filter((child): child is PageNode => child.kind === "element" && child.name === "Screen");
  const opens = (screen: PageNode) => linksIn(screen).some((link) => link.action === "open" && link.target === overlay);
  const screen = screens.find((node) => literalOf(node, "state") === undefined && opens(node)) ?? screens.find(opens);
  const id = screen ? literalOf(screen, "id") : undefined;
  return typeof id === "string" && id ? id : null;
}

/** The navigate / open actions of `root` and every layer in it. */
function linksIn(root: PageNode): ProtoLink[] {
  const out: ProtoLink[] = [];
  const stack: PageNode[] = [root];
  while (stack.length) {
    const node = stack.pop()!;
    for (const [prop, written] of Object.entries(node.props)) {
      // Each value with the trigger it answers to and whether the layer's own trigger holds it (the prop itself, or an
      // action object's onClick: "<prop>.onClick"); deeper actions belong to the layers they render.
      const values: Array<{ value: PageValue; trigger: string; own: boolean }> = [{ value: written, trigger: prop, own: true }];
      while (values.length) {
        const { value, trigger, own } = values.pop()!;
        if (value.kind === "proto" && (value.action === "navigate" || value.action === "open")) {
          const action = value.action;
          const kind = action === "navigate" ? "screen" : "overlay";
          const [arg] = value.args;
          if (typeof arg === "string") out.push({ loc: node.loc, trigger, action, target: arg, frameId: `${kind}:${arg}`, own });
          else if (arg && typeof arg === "object" && !Array.isArray(arg)) {
            for (const [item, target] of Object.entries(arg as Record<string, unknown>)) {
              if (typeof target === "string") out.push({ loc: node.loc, trigger, action, target, frameId: `${kind}:${target}`, own, item });
            }
          }
        } else if (value.kind === "proto") values.push(...nestedActions(value).map((action) => ({ value: action, trigger, own })));
        else if (value.kind === "element") stack.push(value.node);
        else if (value.kind === "fragment") for (const child of value.children) { if (child.kind === "element") stack.push(child); else if (child.kind === "map") stack.push(child.node); }
        else if (value.kind === "array") values.push(...value.items.map((item) => ({ value: item, trigger, own: false })));
        else if (value.kind === "object") {
          for (const [key, field] of Object.entries(value.fields)) {
            const action = own && trigger === prop && key === ACTION_FIELD;
            values.push({ value: field, trigger: action ? `${prop}.${ACTION_FIELD}` : trigger, own: action });
          }
        }
      }
    }
    for (const child of node.children) {
      if (child.kind === "element") stack.push(child);
      else if (child.kind === "map") stack.push(child.node);
    }
  }
  return out;
}

/** The places of every layer holding an action (any `proto.*`, also inside a prop's value): Play's hotspots. Each maps to
 *  the items that lead somewhere when every action it holds leads by item, else to null (the whole layer). */
export function protoSourcesOf(tree: PageTree | null): Map<string, ChoiceItem[] | null> {
  const out = new Map<string, ChoiceItem[] | null>();
  const stack: PageNode[] = tree?.board ? [tree.board] : [];
  while (stack.length) {
    const node = stack.pop()!;
    let whole = false;
    const keys = new Set<string>();
    const values: PageValue[] = Object.values(node.props);
    while (values.length) {
      const value = values.pop()!;
      if (value.kind === "proto") {
        const [arg] = value.args;
        if (arg && typeof arg === "object" && !Array.isArray(arg) && (value.action === "navigate" || value.action === "open")) Object.keys(arg).forEach((key) => keys.add(key));
        else whole = true;
      } else if (value.kind === "element") stack.push(value.node);
      else if (value.kind === "fragment") for (const child of value.children) { if (child.kind === "element") stack.push(child); else if (child.kind === "map") stack.push(child.node); }
      else if (value.kind === "array") values.push(...value.items);
      else if (value.kind === "object") values.push(...Object.values(value.fields));
    }
    if (whole) out.set(node.loc, null);
    else if (keys.size) out.set(node.loc, choiceItemsOf(node).filter((item) => keys.has(item.value)));
    for (const child of node.children) {
      if (child.kind === "element") stack.push(child);
      else if (child.kind === "map") stack.push(child.node);
    }
  }
  return out;
}

/** Every `proto.*` action of `root` and the layers in it (also inside a prop's value): the layer's loc, its action, args. */
export function actionsIn(root: PageNode | null | undefined): Array<{ loc: string; action: string; args: unknown[] }> {
  const out: Array<{ loc: string; action: string; args: unknown[] }> = [];
  const stack: PageNode[] = root ? [root] : [];
  while (stack.length) {
    const node = stack.pop()!;
    const values: PageValue[] = Object.values(node.props);
    while (values.length) {
      const value = values.pop()!;
      if (value.kind === "proto") { out.push({ loc: node.loc, action: value.action, args: value.args }); values.push(...nestedActions(value)); }
      else if (value.kind === "element") stack.push(value.node);
      else if (value.kind === "fragment") for (const child of value.children) { if (child.kind === "element") stack.push(child); else if (child.kind === "map") stack.push(child.node); }
      else if (value.kind === "array") values.push(...value.items);
      else if (value.kind === "object") values.push(...Object.values(value.fields));
    }
    for (const child of node.children) {
      if (child.kind === "element") stack.push(child);
      else if (child.kind === "map") stack.push(child.node);
    }
  }
  return out;
}

/** The Steppers a Change step of the page drives (Play holds their step): on each Screen, the one it names, else the
 *  first (a step in an Overlay drives whichever Screen shows under it). */
export function stepTargetsOf(tree: PageTree | null): Set<string> {
  const names = new Set(actionsIn(tree?.board).filter((entry) => entry.action === "step").map((entry) => stepOf(entry.args).stepper ?? ""));
  const out = new Set<string>();
  if (!names.size) return out;
  for (const screen of (tree?.board?.children ?? []).filter((child): child is PageNode => child.kind === "element" && child.name === "Screen")) {
    for (const name of names) {
      const node = targetLayerOf(screen, "Stepper", name || undefined);
      if (node) out.add(node.loc);
    }
  }
  return out;
}

/** A one-of group Play keeps (W-52 A, docs/research/studio-play-live-controls-2026-10-30.md): sibling ListItems with a
 *  row drawn picked, sibling Chips with one drawn Selected, or sibling RadioButtons. `start`: the item drawn picked (null:
 *  none); `selects`: the start row is drawn `selected` (the pick moves it); `mark`: the trailing check Icon the start row
 *  draws (the pick moves it too); `titles`: each ListItem's written title. */
export type ChoiceGroup = { loc: string; kind: "ListItem" | "Chip" | "RadioButton"; items: readonly string[]; start: string | null; selects: boolean; mark: PageNode | null; titles: ReadonlyMap<string, string> };
/** Play's choice groups by each item's place, and the Chips that open an Overlay holding ListItem groups (by the Chip's
 *  place): the Chip shows the pick. */
export type PlayChoices = { groups: ReadonlyMap<string, ChoiceGroup>; openers: ReadonlyMap<string, readonly ChoiceGroup[]> };

const isOn = (node: PageNode, ...props: string[]) => props.some((prop) => literalOf(node, prop) === true);
/** A prop that reads a prototype variable (`vars.x`, `vars.x === …`; W-52 B): the variable holds it, not Play's pick. */
const readsVars = (value: PageValue | undefined) => value?.kind === "expr" || (value?.kind === "ref" && value.root === "vars");
const boundPick = (node: PageNode) => ["selected", "select", "defaultSelected", "checked", "defaultChecked", "title", "trailing"].some((prop) => readsVars(node.props[prop]));
/** A ListItem's trailing check Icon (icon-check-line, icon-check-solid…), or null. */
const checkMarkOf = (node: PageNode): PageNode | null => {
  const trailing = node.props.trailing;
  if (trailing?.kind !== "element" || trailing.node.name !== "Icon") return null;
  const name = literalOf(trailing.node, "name");
  return typeof name === "string" && /^icon-check(-|$)/.test(name) ? trailing.node : null;
};
/** A Chip that does something of its own with a press: a popover, a Filter table, an Open overlay. */
const chipActs = (node: PageNode) => node.props.popoverItems !== undefined || node.props.onPopoverSelect !== undefined || Object.values(node.props).some((value) => value.kind === "proto" && (value.action === "filter" || value.action === "open"));

/** The one-of group `siblings` make (the layers of one parent, in order), or null. */
function choiceGroupOf(parent: string, siblings: PageNode[]): ChoiceGroup | null {
  for (const kind of ["ListItem", "Chip", "RadioButton"] as const) {
    const items = siblings.filter((node) => node.name === kind);
    if (items.length < 2) continue;
    // A group whose pick a variable holds is the page's (W-52 B): Play leaves it to the variable.
    if (items.some(boundPick)) continue;
    const base = { loc: `${parent}|${kind}`, kind, items: items.map((node) => node.loc) };
    if (kind === "ListItem") {
      const start = items.find((node) => isOn(node, "selected") || checkMarkOf(node)) ?? null;
      if (!start) continue;
      const titles = new Map(items.flatMap((node) => { const title = literalOf(node, "title"); return typeof title === "string" || typeof title === "number" ? [[node.loc, String(title)] as [string, string]] : []; }));
      return { ...base, start: start.loc, selects: isOn(start, "selected"), mark: checkMarkOf(start), titles };
    }
    if (kind === "Chip") {
      const on = items.filter((node) => isOn(node, "selected", "select", "defaultSelected"));
      if (on.length !== 1 || items.some(chipActs)) continue;
      return { ...base, start: on[0].loc, selects: true, mark: null, titles: new Map() };
    }
    return { ...base, start: items.find((node) => isOn(node, "checked", "defaultChecked"))?.loc ?? null, selects: true, mark: null, titles: new Map() };
  }
  return null;
}

/** The page's choice groups and the Chips that show a pick (PlayChoices). Layers drawn from the page data (`.map`) take
 *  none: every row shares one place. */
export function choicesOf(tree: PageTree | null): PlayChoices {
  const groups = new Map<string, ChoiceGroup>();
  const inOverlay = new Map<string, ChoiceGroup[]>();
  const chips = new Map<string, PageNode>();
  const visit = (node: PageNode, overlay: string | null, mapped: boolean) => {
    const inside = node.name === "Overlay" ? String(literalOf(node, "id") ?? "") || null : overlay;
    // A Chip whose words or look read a variable shows the variable, not the pick (W-52 B).
    if (node.name === "Chip" && !mapped && !boundPick(node) && !node.children.some((child) => child.kind === "ref" && child.root === "vars")) chips.set(node.loc, node);
    const lists: PageChild[][] = [node.children, ...Object.values(node.props).flatMap((value) => (value.kind === "fragment" ? [value.children] : []))];
    for (const list of lists) {
      const siblings = list.filter((child): child is PageNode => child.kind === "element");
      const group = mapped ? null : choiceGroupOf(node.loc, siblings);
      if (group) {
        for (const item of group.items) groups.set(item, group);
        if (group.kind === "ListItem" && inside) inOverlay.set(inside, [...(inOverlay.get(inside) ?? []), group]);
      }
      for (const child of list) {
        if (child.kind === "element") visit(child, inside, mapped);
        else if (child.kind === "map") visit(child.node, inside, true);
      }
    }
    for (const value of Object.values(node.props)) if (value.kind === "element") visit(value.node, inside, mapped);
  };
  if (tree?.board) visit(tree.board, null, false);
  const openers = new Map<string, ChoiceGroup[]>();
  for (const link of linksOf(tree)) {
    if (link.action !== "open" || link.item || link.trigger !== ACTION_FIELD || !chips.has(link.loc)) continue;
    const held = inOverlay.get(link.target);
    if (held?.length) openers.set(link.loc, [...(openers.get(link.loc) ?? []), ...held]);
  }
  return { groups, openers };
}
