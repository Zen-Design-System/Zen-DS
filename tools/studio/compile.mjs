// Builder page → React (Studio builder GĐ5 M1, spec docs/research/studio-builder-handoff-spec-2026-10-07.md §3a): a
// `*.zen.tsx` page (tools/studio/dialect.mjs) compiled to one ordinary React component a developer can drop into an app.
// Isomorphic (browser and Node, no Node imports): the Studio's Export dialog loads it lazily (browser-compile.mjs).
//
//   compileReact(text, { file?, locale? }) → { code, component, screens, overlays, handlers, actions, dataType, media } | { error }
//
// - Each Screen is a branch on the current screen (history, so Back works); a Screen with a `state` is the variant shown
//   while the `state` prop names it. Board / Screen / Overlay are the design's runtime: they do not reach the output.
// - proto.navigate("x") → navigate("x") (and onNavigate), open / close → an `overlay` state, back → the history (then
//   onBack), toast → useToast, link → window.open. A TODO(dev) block names every handler to wire. A choice control's
//   per-item action (proto.navigate({ home: "screen-1" })) picks its target by the item the control hands over. A
//   Screen state's target ("orders:filtered") navigates to the Screen and names the state to pass; Filter table and
//   Change step (Play drives the Table and Stepper) become TODO(dev) handlers: the app owns that state.
// - Each Overlay frame's overlay renders with open={overlay === "x"} and onOpenChange.
// - A phone tab bar's More that leads nowhere of its own opens a `moreOpen` BottomSheet of the Sidebar's rows past the
//   fourth, as Studio's Play does (responsive-header.mjs playMoreSheet, component-usage-rules §17).
// - The mock becomes `export const mock` with a type inferred from it; `{mock.x}` reads the `data` prop (default: mock).
// - Prototype variables (W-52 B) become `export const startVars` and a `vars` state: `{vars.x}` reads it, proto.set
//   updates it, proto.if branches on it, proto.run runs its actions in order, and a value control bound to `vars.x`
//   writes it back.
// - A project in another language than US English (`locale`, project.json) says so at the top: the app's ZenProvider
//   sets it, as it sets the theme (dates and the components' built-in labels then read as in the design).
// - `zen-media:` / `zen-asset:` photos become imports from ./assets (the handoff zip carries the files; `mediaFile(kind,
//   key)` names each); `media` lists them.
// - A function the component requires but a page cannot write (standins.mjs) gets a stand-in and a TODO(dev) line; a
//   Table column shows its row's field named by its id. Fields a component's object type lacks are left out.
import { PROPERTY_BINDINGS, SCREEN_CHROME, componentSets, eachElement, localComponents, mainLayerPaths, parsePage, resolveInstance, screenLayout } from "./dialect.mjs";
import { LOCKED_PROP } from "./layer-meta.mjs";
import { literalProp, objectFields, opensItself, requiredFunctions, standInKind } from "./standins.mjs";
import { INSTANCE_LOOK_PROPS, instanceLookCode, instanceLookStyle, takesInstanceLook } from "./instance-look.mjs";
import { pruneHidden } from "./visibility.mjs";
import { operandCode, varsIn } from "./proto-vars.mjs";
import { componentName } from "./component-name.mjs";
import { playMoreSheet } from "./responsive-header.mjs";

export { componentName };

const UNIT = "  ";
const WIDTH = 110;
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const PLAIN_ATTR = /^[^"\\&\r\n\u2028\u2029{}]*$/;
const PLAIN_TEXT = /^[^{}<>&\s\u2028\u2029](?:[^{}<>&\r\n\u2028\u2029]*[^{}<>&\s\u2028\u2029])?$/;
const MEDIA = /^zen-(media|asset):([\w.-]+)$/;

const json = (value) => JSON.stringify(value).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
const literalOf = (node, name) => (node.props[name]?.kind === "literal" ? node.props[name].value : undefined);

/**
 * A TypeScript type for a JSON-like value (lists: the union of their items' shapes, fields missing in some optional).
 * `typed`: data paths ("people.[].theme") read into a prop that takes string literals only, typed as that prop.
 */
function typeOf(value, indent, typed = new Map(), path = []) {
  if (value === null) return "null";
  if (Array.isArray(value)) {
    if (!value.length) return "unknown[]";
    const objects = value.filter((item) => item && typeof item === "object" && !Array.isArray(item));
    if (objects.length === value.length) return `Array<${objectType(objects, indent, typed, [...path, "[]"])}>`;
    const types = [...new Set(value.map((item) => typeOf(item, indent, typed, [...path, "[]"])))];
    return types.length === 1 ? `${types[0]}[]` : `Array<${types.join(" | ")}>`;
  }
  if (typeof value === "object") return objectType([value], indent, typed, path);
  return typeof value === "number" ? "number" : typeof value === "boolean" ? "boolean" : "string";
}

function objectType(objects, indent, typed = new Map(), path = []) {
  const keys = [...new Set(objects.flatMap((object) => Object.keys(object)))];
  if (!keys.length) return "Record<string, never>";
  const inner = indent + UNIT;
  const fields = keys.map((key) => {
    const present = objects.filter((object) => key in object);
    let types = [...new Set(present.map((object) => typeOf(object[key], inner, typed, [...path, key])))];
    // A row's own value of a literal prop (core rebuild M4: `theme={person.theme}`) is typed as the prop, not string.
    const use = typed.get([...path, key].join("."));
    if (use && types.length === 1 && types[0] === "string") types = [`NonNullable<ComponentProps<typeof ${use.component}>[${json(use.prop)}]>`];
    return `${inner}${IDENTIFIER.test(key) ? key : json(key)}${present.length < objects.length ? "?" : ""}: ${types.join(" | ")};`;
  });
  return `{\n${fields.join("\n")}\n${indent}}`;
}

/** A JS literal of JSON-like data, wrapped when long. */
function dataLiteral(value, indent) {
  if (value === null || typeof value !== "object") return typeof value === "string" ? json(value) : String(value);
  const inner = indent + UNIT;
  if (Array.isArray(value)) {
    const items = value.map((item) => dataLiteral(item, inner));
    const flat = `[${items.join(", ")}]`;
    return !flat.includes("\n") && indent.length + flat.length <= WIDTH ? flat : `[\n${items.map((item) => `${inner}${item},`).join("\n")}\n${indent}]`;
  }
  const fields = Object.entries(value).map(([key, field]) => `${IDENTIFIER.test(key) ? key : json(key)}: ${dataLiteral(field, inner)}`);
  if (!fields.length) return "{}";
  const flat = `{ ${fields.join(", ")} }`;
  return !flat.includes("\n") && indent.length + flat.length <= WIDTH ? flat : `{\n${fields.map((field) => `${inner}${field},`).join("\n")}\n${indent}}`;
}

/**
 * The compiler's state for one page: what the output uses (components, handlers, media) so the imports and the
 * component's body hold exactly that.
 */
function createContext(mediaFile, mock) {
  // `frame`: the Screen or Overlay being compiled ("screen:people", "overlay:invite"), for `actions`.
  // `rows`: the .map rows being compiled (their item name and data path); `typed`: data read into literal props.
  return { components: new Set(), uses: new Set(), media: new Map(), handlers: [], actions: [], frame: null, mediaFile, mock, rows: [], typed: new Map() };
}

/** The file a photo has in the export's assets/: a library photo is a .webp named after its key; an upload keeps its name. */
const defaultMediaFile = (kind, key) => (kind === "media" && !/\.[a-z0-9]+$/i.test(key) ? `${key}.webp` : key);

const mediaName = (ctx, key, kind) => {
  const id = `${kind}:${key}`;
  if (!ctx.media.has(id)) {
    const base = key.replace(/\.[a-z0-9]+$/i, "").replace(/[^A-Za-z0-9]+(.)?/g, (_, next) => (next ? next.toUpperCase() : ""));
    ctx.media.set(id, { key, kind, file: ctx.mediaFile(kind, key), name: `${/^[A-Za-z]/.test(base) ? base : `photo${base}`}Photo` });
  }
  return ctx.media.get(id).name;
};

/** The data path a ref reads ("people.[].theme" for `person.theme` in `mock.people.map`), or null. */
function dataPath(ref, ctx) {
  if (ref.root === "mock") return ref.path;
  const row = [...ctx.rows].reverse().find((entry) => entry.item === ref.root);
  return row ? [...row.path, ...ref.path] : null;
}

/** A ref (`mock.a.b`, `item.c`) as code: mock reads the `data` prop. */
const refCode = (value) => [value.root === "mock" ? "data" : value.root, ...value.path.map((key) => (IDENTIFIER.test(key) ? `.${key}` : `[${json(key)}]`))].join("");
/** A ref as code, noting a read of the `vars` state. */
const readCode = (value, ctx) => {
  if (value.root === "vars") ctx.uses.add("varsRead");
  return refCode(value);
};
/** An operand (proto-vars.mjs) as code, noting a read of the `vars` state. */
const operandRead = (operand, ctx) => {
  if (varsIn(operand).length) ctx.uses.add("varsRead");
  return operandCode(operand);
};
/** A value control's controlled prop and the handler that reports a change: bound to `vars.x`, it writes the variable. */
const TWO_WAY = {
  Toggle: ["checked", "onCheckedChange"], ToggleListItem: ["checked", "onCheckedChange"], Checkbox: ["checked", "onCheckedChange"],
  Segmented: ["value", "onValueChange"], Tabs: ["value", "onValueChange"], ChipGroup: ["value", "onValueChange"], SelectField: ["value", "onValueChange"],
  InputField: ["value", "onValueChange"], TextAreaField: ["value", "onValueChange"], Search: ["value", "onValueChange"],
};
/** A handler code called with what the trigger handed over (several actions and Conditional's branches). */
const calledWith = (handler) => `((${handler}) as (choice?: unknown) => void)(choice);`;

/** A proto action as the handler code a prop receives. */
function protoCode(value, ctx, where) {
  // Prototype variables (W-52 B): a functional update, so several Set variable in a row each see the last.
  if (value.action === "set") {
    const [name, to] = value.args;
    ctx.uses.add("varsSet");
    return `() => setVars((vars) => ({ ...vars, ${IDENTIFIER.test(name) ? name : json(name)}: ${operandCode(to)} }))`;
  }
  if (value.action === "run") return `(choice?: unknown) => { ${value.args.map((step) => calledWith(protoCode(step, ctx, where))).join(" ")} }`;
  if (value.action === "if") {
    const [condition, then, otherwise] = value.args;
    const branch = (step) => calledWith(protoCode(step, ctx, where));
    return `(choice?: unknown) => { if (${operandRead(condition, ctx)}) ${branch(then)}${otherwise ? ` else ${branch(otherwise)}` : ""} }`;
  }
  const [arg] = value.args;
  // Its options (animation, After delay's delay) go to the handoff; the code switches screens without animating.
  const options = value.args[value.action === "close" || value.action === "back" ? 0 : 1];
  ctx.actions.push({ frame: ctx.frame, where, action: value.action, target: arg === undefined || arg === options ? null : arg, ...(options && typeof options === "object" ? { options } : {}) });
  // One target per item of a choice control (`proto.navigate({ home: "screen-1" })`): the item the control hands over
  // (its value, or the item with its id) picks the entry; an item without one does nothing.
  if ((value.action === "navigate" || value.action === "open") && arg && typeof arg === "object" && !Array.isArray(arg)) {
    ctx.uses.add("choice");
    const entries = Object.entries(arg).map(([item, target]) => `${item} → ${target}`).join(", ");
    if (value.action === "navigate") {
      ctx.uses.add("navigate");
      ctx.handlers.push(`${where} navigates by the chosen item (${entries})`);
      return `(choice: unknown) => { const to = (${dataLiteral(arg, "")} as Record<string, Parameters<typeof navigate>[0] | undefined>)[choiceKey(choice)]; if (to) navigate(to); }`;
    }
    ctx.uses.add("overlay");
    return `(choice: unknown) => { const to = (${dataLiteral(arg, "")} as Record<string, string | undefined>)[choiceKey(choice)]; if (to) setOverlay(to as Parameters<typeof setOverlay>[0]); }`;
  }
  switch (value.action) {
    case "navigate": {
      ctx.uses.add("navigate");
      const [screen, state] = String(arg).split(":");
      ctx.handlers.push(state ? `${where} navigates to "${screen}" in its "${state}" state: pass state="${state}"` : `${where} navigates to "${arg}"`);
      return `() => navigate(${json(screen)})`;
    }
    case "filter": {
      const filter = arg && typeof arg === "object" ? arg : {};
      ctx.handlers.push(`${where} filters ${filter.table ? `the Table "${filter.table}"` : "the screen's Table"} by ${filter.column ? `its "${filter.column}" column` : "any column"}${filter.value ? ` = "${filter.value}"` : " (the value it hands over)"}: filter the rows in the app`);
      return "() => undefined";
    }
    case "step": ctx.handlers.push(`${where} moves ${value.args[1]?.stepper ? `the Stepper "${value.args[1].stepper}"` : "the screen's Stepper"} to its ${arg === "previous" ? "previous" : "next"} step: keep the step in state`); return "() => undefined";
    case "open": ctx.uses.add("overlay"); return `() => setOverlay(${json(String(arg))})`;
    case "close": ctx.uses.add("overlay"); return "() => setOverlay(null)";
    case "back": ctx.uses.add("back"); return "back";
    case "toast": ctx.uses.add("toast"); ctx.handlers.push(`${where} shows a toast: replace it with the real outcome`); return `() => toast(${dataLiteral(arg && typeof arg === "object" ? arg : { title: String(arg ?? "") }, "")})`;
    case "link": ctx.handlers.push(`${where} opens ${arg}`); return `() => window.open(${json(String(arg))}, "_blank", "noopener,noreferrer")`;
    default: return "() => undefined";
  }
}

/** A prop value inside {…}. */
function valueCode(value, ctx, indent, where) {
  switch (value.kind) {
    case "literal": {
      const media = typeof value.value === "string" ? MEDIA.exec(value.value) : null;
      if (media) return mediaName(ctx, media[2], media[1]);
      return value.value === undefined ? "undefined" : typeof value.value === "string" ? json(value.value) : dataLiteral(value.value, indent);
    }
    case "array": {
      const items = value.items.map((item) => valueCode(item, ctx, indent + UNIT, where));
      const flat = `[${items.join(", ")}]`;
      return !flat.includes("\n") && indent.length + flat.length <= WIDTH ? flat : `[\n${items.map((item) => `${indent}${UNIT}${item},`).join("\n")}\n${indent}]`;
    }
    case "object": {
      const fields = Object.entries(value.fields).map(([key, field]) => `${IDENTIFIER.test(key) ? key : json(key)}: ${valueCode(field, ctx, indent + UNIT, `${where}.${key}`)}`);
      if (!fields.length) return "{}";
      const flat = `{ ${fields.join(", ")} }`;
      return !flat.includes("\n") && indent.length + flat.length <= WIDTH ? flat : `{\n${fields.map((field) => `${indent}${UNIT}${field},`).join("\n")}\n${indent}}`;
    }
    case "element": return elementCode(value.node, ctx, indent);
    case "fragment": {
      // A slot holding several layers (Figma's slot): they stay side by side in the prop, the component lays them out.
      const kids = value.children.map((child) => childCode(child, ctx, indent + UNIT));
      const flat = `<>${kids.join("")}</>`;
      return !flat.includes("\n") && indent.length + flat.length <= WIDTH ? flat : `<>\n${kids.map((kid) => `${indent}${UNIT}${kid}`).join("\n")}\n${indent}</>`;
    }
    case "proto": return protoCode(value, ctx, where);
    case "ref": return readCode(value, ctx);
    case "expr": return operandRead(value, ctx);
    case "code": return value.code;
    default: return "undefined";
  }
}

function attribute(name, value, ctx, indent, where) {
  if (value.kind === "literal" && value.value === true) return name;
  if (value.kind === "literal" && typeof value.value === "string" && PLAIN_ATTR.test(value.value) && !MEDIA.test(value.value)) return `${name}="${value.value}"`;
  return `${name}={${valueCode(value, ctx, indent, where)}}`;
}

const isRun = (child) => child.kind === "element" && child.name === "TextRun";
const onlyWords = (node) => node.children.every((child) => child.kind === "text" || (isRun(child) && onlyWords(child)));
const isRichText = (node) => node.children.some(isRun) && onlyWords(node);
/** A rich text's children on one line: words (edge spaces kept) and TextRuns (edit/richText.ts runsCode). */
function richCode(children, ctx) {
  return children.map((child) => {
    if (child.kind === "text") return /[\n\r{}<>]|&[A-Za-z#]|\s{2}/.test(child.value) ? `{${json(child.value)}}` : child.value;
    ctx.components.add(child.name);
    const props = Object.entries(child.props).map(([name, value]) => attribute(name, value, ctx, "", `<${child.name}> ${name}`));
    return `<${child.name}${props.length ? ` ${props.join(" ")}` : ""}>${richCode(child.children, ctx)}</${child.name}>`;
  }).join("");
}

function childCode(child, ctx, indent) {
  if (child.kind === "code") return child.code;
  if (child.kind === "text") return PLAIN_TEXT.test(child.value) ? child.value : `{${json(child.value)}}`;
  if (child.kind === "ref") return `{${readCode(child, ctx)}}`;
  if (child.kind === "map") {
    const inner = indent + UNIT;
    const list = dataPath(child.source, ctx);
    if (list) ctx.rows.push({ item: child.item, path: [...list, "[]"] });
    const row = elementCode(child.node, ctx, inner, [["key", "index"]]);
    if (list) ctx.rows.pop();
    return `{${refCode(child.source)}.map((${child.item}, index) => (\n${inner}${row}\n${indent}))}`;
  }
  return elementCode(child, ctx, indent);
}

const STAND_IN = { void: "() => {}", null: "() => null", string: '() => ""' };

/** The element's props with a stand-in for each function its component requires that the page lacks (standins.mjs). */
function withStandIns(node, ctx) {
  const required = requiredFunctions(node.name);
  if (!required) return node.props;
  const props = { ...node.props };
  for (const [name, signature] of Object.entries(required.props ?? {})) {
    const kind = props[name] === undefined ? standInKind(signature) : null;
    if (!kind) continue;
    props[name] = { kind: "code", code: STAND_IN[kind] };
    ctx.handlers.push(`<${node.name}> ${name}: not in the design (a stand-in ${kind === "void" ? "does" : "draws"} nothing)`);
  }
  for (const [name, fields] of Object.entries(required.fields ?? {})) {
    const value = props[name];
    const fill = (object) => {
      if (object.kind !== "object") return object;
      const added = {};
      for (const [field, signature] of Object.entries(fields)) {
        if (object.fields[field] !== undefined) continue;
        const kind = standInKind(signature);
        if (!kind) continue;
        added[field] = { kind: "code", code: STAND_IN[kind] };
        ctx.handlers.push(`<${node.name}> ${name}.${field}: not in the design (a stand-in ${kind === "void" ? "does" : "draws"} nothing)`);
      }
      return Object.keys(added).length ? { kind: "object", fields: { ...object.fields, ...added } } : object;
    };
    if (value?.kind === "object") props[name] = fill(value);
    else if (value?.kind === "array") props[name] = { kind: "array", items: value.items.map(fill) };
  }
  return props;
}

/**
 * The element's props without the fields its component's object types do not have (an option's `at`: the design's own
 * data, which the component ignores and TypeScript refuses in a literal).
 */
function knownFieldsOnly(node) {
  const known = objectFields(node.name);
  if (!known) return node;
  const props = { ...node.props };
  for (const [name, fields] of Object.entries(known)) {
    const keep = new Set(fields);
    const trim = (object) => (object.kind === "object" ? { kind: "object", fields: Object.fromEntries(Object.entries(object.fields).filter(([key]) => keep.has(key))) } : object);
    const value = props[name];
    if (value?.kind === "object") props[name] = trim(value);
    else if (value?.kind === "array") props[name] = { kind: "array", items: value.items.map(trim) };
  }
  return { ...node, props };
}

/** A component property's or variant property's name as a prop of the exported function ("Show icon" → showIcon). */
export const propIdentifier = (name) => {
  const words = String(name).replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(/\s+/).filter(Boolean);
  const id = words.map((word, index) => (index ? word[0].toUpperCase() + word.slice(1) : word[0].toLowerCase() + word.slice(1))).join("");
  return /^[A-Za-z_$]/.test(id) ? id : `p${id}`;
};

/** An instance's `overrides` (F7b) as layer path → literal props, or null. */
function overridesOf(node) {
  const value = node.props.overrides;
  if (value?.kind !== "object") return null;
  return Object.fromEntries(Object.entries(value.fields).flatMap(([path, layer]) => (layer.kind === "object"
    ? [[path, Object.fromEntries(Object.entries(layer.fields).flatMap(([name, field]) => (field.kind === "literal" ? [[name, field.value]] : [])))]]
    : [])));
}

/** A literal as JSX attribute code: `name="text"`, `name={true}`. */
const attrCode = (name, value) => (typeof value === "string" ? `${name}=${json(value)}` : `${name}={${json(value)}}`);

/**
 * The props the export makes for instance overrides that no component property carries (the user's choice,
 * 2026-10-20: "cách 3"). An override of a layer of the main becomes a prop of the component's function, defaulting to
 * the main's own value, and each instance passes its value. One prop per layer and kind: its words (`text`), its
 * visibility (`showText`), one of its props (`textTone`), or a nested instance's variant or property value (`chipSize`).
 * An override below a layer the main does not list (a library component's own layer, a nested instance's) stays a note.
 * Returns local id → Map("<path>\u0000<key>" → { ident, path, key, kind, name, type }).
 */
function overrideProps(ctx) {
  const out = new Map();
  eachElement(ctx.page.board, (node) => {
    if (node.name !== "Use") return;
    const table = overridesOf(node);
    if (!table) return;
    const resolved = resolveInstance(ctx.page, node, ctx.model);
    const localId = resolved?.set?.id ?? resolved?.main.id;
    const main = resolved ? ctx.model.mains.find((entry) => entry.id === resolved.main.id) : null;
    if (!localId || !main) return;
    const byPath = new Map([...mainLayerPaths(main, ctx.model)].map(([layer, path]) => [path, layer]));
    const given = new Set(Object.keys(node.props.props?.kind === "object" ? node.props.props.fields : {}));
    const own = out.get(localId) ?? new Map();
    for (const [path, props] of Object.entries(table)) {
      const layer = byPath.get(path);
      if (!layer) continue;
      for (const [key, value] of Object.entries(props)) {
        // A bound layer's override is its property's value (instanceCall): no prop of its own.
        if (key === "children" && typeof literalOf(layer, "data-prop-text") === "string" && !given.has(literalOf(layer, "data-prop-text"))) continue;
        if (key === "hidden" && typeof literalOf(layer, "data-prop-visible") === "string" && !given.has(literalOf(layer, "data-prop-visible"))) continue;
        const nested = /^(variant|props)\.(.+)$/.exec(key);
        if (nested && layer.name !== "Use") continue;
        const kind = nested ? nested[1] : key === "children" ? "children" : key === "hidden" ? "hidden" : "prop";
        const id = `${path}\u0000${key}`;
        if (own.has(id)) continue;
        const base = path.replace(/\[(\d+)\]/g, " $1").replace(/\//g, " ");
        const words = kind === "children" ? base : kind === "hidden" ? `show ${base}` : kind === "prop" ? `${base} ${key}` : `${base} ${nested[2]}`;
        own.set(id, { words, path, key, kind, name: nested ? nested[2] : key, type: kind === "hidden" ? "boolean" : typeof value === "number" ? "number" : typeof value === "boolean" ? "boolean" : "string" });
      }
    }
    if (own.size) out.set(localId, own);
  });
  return out;
}

/** The main's own value of a generated prop at its layer: a Text's words, its visibility, a prop, a nested instance's value. */
function generatedDefault(entry, layer, ctx) {
  if (entry.kind === "children") { const text = layer.children.find((child) => child.kind === "text"); return text ? String(text.value).trim() : undefined; }
  if (entry.kind === "hidden") return literalOf(layer, "hidden") !== true;
  if (entry.kind === "prop") return literalOf(layer, entry.name);
  const nested = resolveInstance(ctx.page, layer, ctx.model);
  return entry.kind === "variant" ? nested?.variant?.[entry.name] : nested?.values?.[entry.name];
}

function instanceCall(node, ctx, indent = "", generatedValues = null) {
  // An instance of another page's component (Libraries' project components): that page's code exports it, not this one.
  const page = literalOf(node, "page");
  if (typeof page === "string") return `{/* ${String(literalOf(node, "of") ?? "")}: a component of page ${page} (export that page for its code) */}`;
  const resolved = resolveInstance(ctx.page, node, ctx.model);
  const local = resolved ? ctx.locals?.get(resolved.set?.id ?? resolved.main.id) : null;
  if (!resolved || !local) return "{null}";
  ctx.localUsed.add(local.id);
  // Its overrides (F7b): one of a layer bound to a property is that property's value (Figma sets the property); any
  // other has no prop in the component's function, so it is noted in the tag for the developer.
  const values = { ...resolved.values };
  const given = new Set(Object.keys(node.props.props?.kind === "object" ? node.props.props.fields : {}));
  const notes = [];
  const generatedProps = [];
  const generated = ctx.overrideProps?.get(local.id);
  const overrides = overridesOf(node);
  if (overrides) {
    const main = ctx.model.mains.find((entry) => entry.id === resolved.main.id);
    const byPath = new Map([...mainLayerPaths(main, ctx.model)].map(([layer, path]) => [path, layer]));
    for (const [path, props] of Object.entries(overrides)) {
      const layer = byPath.get(path);
      for (const [name, value] of Object.entries(props)) {
        const text = layer ? literalOf(layer, "data-prop-text") : undefined;
        const visible = layer ? literalOf(layer, "data-prop-visible") : undefined;
        const made = generated?.get(`${path}\u0000${name}`);
        if (name === "children" && typeof text === "string" && !given.has(text)) values[text] = String(value);
        else if (name === "hidden" && typeof value === "boolean" && typeof visible === "string" && !given.has(visible)) values[visible] = !value;
        else if (made) generatedProps.push(attrCode(made.ident, made.kind === "hidden" ? value !== true : value));
        else notes.push(`${path}: ${name}=${JSON.stringify(value)}`);
      }
    }
  }
  const props = [];
  // A nested instance inside a component's function takes the outer function's generated props for its values.
  const fromOuter = (kind, name) => generatedValues?.[kind]?.[name];
  if (local.set) for (const axis of local.set.axes) {
    const outer = fromOuter("variant", axis.name);
    props.push(outer ? `${propIdentifier(axis.name)}={${outer}}` : `${propIdentifier(axis.name)}=${json(resolved.variant[axis.name] ?? axis.values[0])}`);
  }
  for (const property of local.properties) {
    if (property.type === "slot") continue;
    const outer = fromOuter("props", property.name);
    if (outer) { props.push(`${propIdentifier(property.name)}={${outer}}`); continue; }
    const value = values[property.name];
    if (value === undefined || value === property.default) continue;
    props.push(typeof value === "string" ? `${propIdentifier(property.name)}=${json(value)}` : `${propIdentifier(property.name)}={${json(value)}}`);
  }
  props.push(...generatedProps);
  // What it puts in its main's slots (F7b): the layers, as the slot prop.
  const slots = node.props.slots?.kind === "object" ? node.props.slots.fields : {};
  for (const property of local.properties) {
    const content = property.type === "slot" ? slots[property.name] : undefined;
    if (content && (content.kind === "element" || content.kind === "fragment")) props.push(`${propIdentifier(property.name)}={${valueCode(content, ctx, indent, `slots.${property.name}`)}}`);
  }
  if (notes.length) props.push(`/* Figma overrides of this instance (no prop in ${local.fn}): ${notes.join("; ").replace(/\*\//g, "* /")} */`);
  return `<${local.fn}${props.length ? ` ${props.join(" ")}` : ""} />`;
}

/** An element; `extra`: [name, code] props written first (a list row's key, an overlay's open state). */
function elementCode(node, ctx, indent, extra = []) {
  // The root of a component's function: a binding that hides it is a ternary there, a `{… && …}` anywhere else.
  const atRoot = ctx.atRoot;
  ctx.atRoot = false;
  // A page-local component (Figma's main, <Component>) and its instances (<Use>) are calls of its function (compileReact
  // writes one per main or set, named from its name); a component set's frame is the design's, not the app's.
  if (node.name === "ComponentSet") return `{/* ${String(literalOf(node, "name") ?? "Component set").replace(/\*\//g, "* /")}: its variants are one function */}`;
  // Inside a component's function: this layer's generated props (overrideProps), by its path in the main.
  const layerPath = ctx.layerPathOf?.get(node);
  const made = layerPath !== undefined && ctx.generated ? [...ctx.generated.values()].filter((entry) => entry.path === layerPath) : [];
  if (node.name === "Component") return instanceCall({ ...node, props: { of: node.props.id } }, ctx, indent);
  if (node.name === "Use") {
    const generatedValues = { variant: {}, props: {} };
    for (const entry of made) if (entry.kind === "variant" || entry.kind === "props") generatedValues[entry.kind][entry.name] = entry.read;
    return instanceCall(node, ctx, indent, made.length ? generatedValues : null);
  }
  // Inside a component's function, a layer bound to a component property reads the function's prop (Figma's text,
  // boolean and instance swap properties); the binding attributes are the design's.
  const binding = ctx.bindings ? Object.fromEntries(Object.keys(PROPERTY_BINDINGS).flatMap((attr) => (typeof literalOf(node, attr) === "string" ? [[attr, literalOf(node, attr)]] : []))) : {};
  if (Object.keys(PROPERTY_BINDINGS).some((attr) => node.props[attr])) node = { ...node, props: Object.fromEntries(Object.entries(node.props).filter(([name]) => !(name in PROPERTY_BINDINGS))) };
  const swap = binding["data-prop-swap"] ? ctx.bindings.get(binding["data-prop-swap"]) : null;
  if (swap && node.name === "Icon") {
    extra = [...extra, ["name", swap]];
    node = { ...node, props: Object.fromEntries(Object.entries(node.props).filter(([name]) => name !== "name")) };
  }
  // A slot layer (Figma's slot): the instance's layers, else the main's own.
  const slot = binding["data-prop-slot"] ? ctx.slotBindings?.get(binding["data-prop-slot"]) : null;
  if (slot) node = { ...node, children: node.children.length ? [{ kind: "code", code: `{${slot} ?? <>` }, ...node.children, { kind: "code", code: "</>}" }] : [{ kind: "code", code: `{${slot}}` }] };
  const text = binding["data-prop-text"] ? ctx.bindings.get(binding["data-prop-text"]) : null;
  if (text) node = { ...node, children: [{ kind: "code", code: `{${text}}` }] };
  // Generated props (instance overrides no property carries): the layer's words, one of its props, its visibility.
  for (const entry of made) {
    if (entry.kind === "children" && !text) node = { ...node, children: [{ kind: "code", code: `{${entry.read}}` }] };
    else if (entry.kind === "prop") node = { ...node, props: { ...node.props, [entry.name]: { kind: "code", code: entry.read } } };
  }
  const shownByOverride = made.find((entry) => entry.kind === "hidden");
  if (shownByOverride) {
    const inner = elementCode({ ...node, props: Object.fromEntries(Object.entries(node.props).filter(([name]) => name !== "hidden")) }, { ...ctx, layerPathOf: null, atRoot: false }, indent + UNIT, extra);
    // `show ?? true` in parentheses: JavaScript refuses ?? beside && or ?: without them.
    const shown = shownByOverride.read.includes("??") ? `(${shownByOverride.read})` : shownByOverride.read;
    return atRoot ? `${shown} ? (\n${indent}${UNIT}${inner}\n${indent}) : null` : `{${shown} && (\n${indent}${UNIT}${inner}\n${indent})}`;
  }
  // A visibility a prototype variable holds (W-52 B, `hidden={!vars.signedIn}`): drawn while the condition says so.
  const hiddenIf = node.props.hidden;
  if (hiddenIf?.kind === "expr" || (hiddenIf?.kind === "ref" && hiddenIf.root === "vars")) {
    const inner = elementCode({ ...node, props: Object.fromEntries(Object.entries(node.props).filter(([name]) => name !== "hidden")) }, ctx, indent + UNIT, extra);
    const shown = operandRead(hiddenIf.kind === "expr" && hiddenIf.op === "!" ? hiddenIf.args[0] : { kind: "expr", op: "!", args: [hiddenIf] }, ctx);
    return atRoot ? `${shown} ? (\n${indent}${UNIT}${inner}\n${indent}) : null` : `{${shown} && (\n${indent}${UNIT}${inner}\n${indent})}`;
  }
  const shownIf = binding["data-prop-visible"] ? ctx.bindings.get(binding["data-prop-visible"]) : null;
  if (shownIf) {
    const inner = elementCode(node, ctx, indent + UNIT, extra);
    return atRoot ? `${shownIf} ? (\n${indent}${UNIT}${inner}\n${indent}) : null` : `{${shownIf} && (\n${indent}${UNIT}${inner}\n${indent})}`;
  }
  ctx.components.add(node.name.split(".")[0]);
  const inner = indent + UNIT;
  for (const [name, value] of Object.entries(node.props)) {
    const path = value.kind === "ref" && literalProp(node.name, name) ? dataPath(value, ctx) : null;
    if (path) ctx.typed.set(path.join("."), { component: node.name, prop: name });
  }
  // While hovering (Open overlay): the overlay shows while the pointer stays.
  const hover = node.props.whileHovering;
  const hovering = [];
  if (hover) {
    node = { ...node, props: Object.fromEntries(Object.entries(node.props).filter(([name]) => name !== "whileHovering")) };
    if (hover.kind === "proto" && hover.action === "open" && typeof hover.args[0] === "string") {
      ctx.uses.add("overlay");
      ctx.actions.push({ frame: ctx.frame, where: `<${node.name}> whileHovering`, action: "hover", target: hover.args[0] });
      hovering.push(["onPointerEnter", `() => setOverlay(${json(hover.args[0])})`], ["onPointerLeave", "() => setOverlay(null)"]);
    }
  }
  // A value control bound to a prototype variable writes it back, as Play does (unless the page handles the change).
  const twoWay = TWO_WAY[node.name];
  const bound = twoWay ? node.props[twoWay[0]] : undefined;
  if (bound?.kind === "ref" && bound.root === "vars" && !node.props[twoWay[1]]) {
    ctx.uses.add("varsSet");
    const key = bound.path[0];
    extra = [...extra, [twoWay[1], `(next) => setVars((vars) => ({ ...vars, ${IDENTIFIER.test(key) ? key : json(key)}: next }))`]];
  }
  // A Zen instance's own opacity and blend (Figma's Appearance, instance-look.mjs): its style in the code.
  if (takesInstanceLook(node.name) && INSTANCE_LOOK_PROPS.some((name) => node.props[name])) {
    const style = instanceLookStyle({ opacity: literalOf(node, "opacity"), blendMode: literalOf(node, "blendMode") });
    node = { ...node, props: Object.fromEntries(Object.entries(node.props).filter(([name]) => !INSTANCE_LOOK_PROPS.includes(name))) };
    if (style) extra = [...extra, ["style", instanceLookCode(style)]];
  }
  const props = [
    ...[...extra, ...hovering].map(([name, code]) => `${name}={${code}}`),
    // A layer's lock is the Studio's (layer-meta.mjs); its data-name goes with the code.
    ...Object.entries(withStandIns(knownFieldsOnly(node), ctx)).filter(([name]) => name !== LOCKED_PROP).map(([name, value]) => attribute(name, value, ctx, inner, `<${node.name}> ${name}`)),
  ];
  const oneLine = props.every((prop) => !prop.includes("\n")) && indent.length + node.name.length + 2 + props.join(" ").length <= WIDTH;
  const open = !props.length ? `<${node.name}` : oneLine ? `<${node.name} ${props.join(" ")}` : `<${node.name}\n${props.map((prop) => `${inner}${prop}`).join("\n")}\n${indent}`;
  if (!node.children.length) return oneLine ? `${open} />` : `${open}/>`;
  // Words with styles of their own (TextRun) stay one line of words and runs, as a person writes them.
  if (oneLine && isRichText(node)) return `${open}>${richCode(node.children, ctx)}</${node.name}>`;
  const kids = node.children.map((child) => childCode(child, ctx, inner));
  if (oneLine && kids.length === 1 && (node.children[0].kind === "text" || node.children[0].kind === "ref" || node.children[0].kind === "code") && indent.length + open.length + kids[0].length + node.name.length + 4 <= WIDTH) return `${open}>${kids[0]}</${node.name}>`;
  return `${open}>\n${kids.map((kid) => `${inner}${kid}`).join("\n")}\n${indent}</${node.name}>`;
}

/**
 * A Screen's tab bar (a `bottomNavigation` value) whose More leads nowhere of its own, as Studio's Play draws it
 * (responsive-header.mjs playMoreSheet): its onValueChange opens the page's `moreOpen` sheet for More and runs the bar's
 * own handler for the other tabs; the sheet is kept for the page's root (ctx.moreSheets). Any other value as it is.
 */
function withMoreSheet(screen, bar, ctx) {
  if (bar?.kind !== "element" || bar.node.name !== "BottomNavigation") return bar;
  const sheet = playMoreSheet(screen, { mock: ctx.mock });
  if (!sheet) return bar;
  ctx.uses.add("more");
  const id = String(literalOf(screen, "id"));
  if (!ctx.moreSheets.has(id)) ctx.moreSheets.set(id, sheet);
  const handler = bar.node.props.onValueChange;
  const others = handler ? valueCode(handler, ctx, "", "<BottomNavigation> onValueChange") : null;
  const code = others ? `(choice: string) => { if (choice === "more") { setMoreOpen(true); return; } const tabs: (choice: string) => void = ${others}; tabs(choice); }` : '(choice: string) => { if (choice === "more") setMoreOpen(true); }';
  return { kind: "element", node: { ...bar.node, props: { ...bar.node.props, onValueChange: { kind: "code", code } } } };
}

/** A Screen's content as one expression (several children in a fragment). */
function screenContent(screen, ctx, indent) {
  const part = (prop) => (screen.props[prop]?.kind === "element" ? screen.props[prop].node : null);
  const layout = screenLayout(screen.props.device?.value ?? "desktop", screen.props.layout?.value);
  const shown = SCREEN_CHROME.filter((entry) => entry.layout === layout && part(entry.prop));
  const blank = (child) => child.kind === "text" && !child.value.trim();
  const all = screen.children.filter((child) => !blank(child));
  // A Screen on its master layout (a root AppShell) exports one AppShell for every width: the Screen's phone parts
  // become its topNavigation / bottomNavigation, which it draws under 744px (component-usage-rules §17).
  const shell = all.length === 1 && all[0].kind === "element" && all[0].name === "AppShell" ? all[0] : null;
  if (shell) {
    const props = { ...shell.props };
    for (const prop of ["topNavigation", "bottomNavigation"]) if (!props[prop] && part(prop)) props[prop] = screen.props[prop];
    if (props.bottomNavigation) props.bottomNavigation = withMoreSheet(screen, props.bottomNavigation, ctx);
    return elementCode({ ...shell, props }, ctx, indent);
  }
  // The master layout (a root AppShell, screen-frame.mjs) is the desktop layout's: a phone shows its content only.
  const kids = layout === "mobile" && all.length === 1 && all[0].kind === "element" && all[0].name === "AppShell" ? all[0].children.filter((child) => !blank(child)) : all;
  if (!shown.length) {
    if (kids.length === 1 && kids[0].kind === "element") {
      // The screen's one layer stands where an expression goes: a condition on it is a ternary.
      ctx.atRoot = true;
      return elementCode(kids[0], ctx, indent);
    }
    const inner = indent + UNIT;
    return `<>\n${kids.map((kid) => `${inner}${childCode(kid, ctx, inner)}`).join("\n")}\n${indent}</>`;
  }
  // The app frame (Screen's sidebar · header, or top · bottom navigation): an AppShell around the page on desktop,
  // the bars above and below it on a phone.
  const inner = indent + UNIT;
  const content = kids.map((kid) => `${inner}${childCode(kid, ctx, inner)}`);
  if (layout === "desktop") {
    ctx.components.add("AppShell");
    const sidebar = part("sidebar");
    const header = part("header");
    const open = sidebar ? `<AppShell sidebar={${elementCode(sidebar, ctx, inner)}}>` : "<AppShell>";
    return [open, ...(header ? [`${inner}${elementCode(header, ctx, inner)}`] : []), ...content, `${indent}</AppShell>`].join("\n");
  }
  const top = part("topNavigation");
  const bottom = withMoreSheet(screen, screen.props.bottomNavigation, ctx)?.node ?? null;
  return ["<>", ...(top ? [`${inner}${elementCode(top, ctx, inner)}`] : []), ...content, ...(bottom ? [`${inner}${elementCode(bottom, ctx, inner)}`] : []), `${indent}</>`].join("\n");
}

/**
 * The page compiled to one React component; `file` names the design in the header comment, `suffix` ends the component's
 * name (Page; Template when Promote writes it into src/templates/studio).
 */
export function compileReact(text, { file, mediaFile = defaultMediaFile, suffix = "Page", locale = "en-US" } = {}) {
  const page = parsePage(text);
  if (page.errors.length || !page.board) return { error: page.errors[0] ? `line ${page.errors[0].line}: ${page.errors[0].message}` : "The page has no board" };
  const title = String(page.header?.title ?? "Untitled");
  const name = componentName(title);
  // Each frame as its layout draws it: hidden layers and switched-off slots left out (tools/studio/visibility.mjs).
  const frames = page.board.children.filter((child) => child.kind === "element").map((node) => pruneHidden(node, node.name === "Screen" ? screenLayout(literalOf(node, "device") ?? "desktop", literalOf(node, "layout")) : undefined)).filter(Boolean);
  const screens = frames.filter((node) => node.name === "Screen");
  const overlays = frames.filter((node) => node.name === "Overlay");
  if (!screens.length) return { error: "The page has no Screen" };
  const ctx = createContext(mediaFile, page.mock ?? {});
  ctx.moreSheets = new Map();
  // Page-local components: one function each, named from the component's name (a name a layer of the page already uses
  // takes "Block"; a repeat takes a number).
  const taken = new Set([name]);
  eachElement(page.board, (node) => taken.add(node.name.split(".")[0]));
  ctx.locals = new Map();
  ctx.localUsed = new Set();
  ctx.page = page;
  ctx.model = { mains: localComponents(page), sets: componentSets(page) };
  const fnName = (title) => {
    let fn = componentName(title);
    if (taken.has(fn)) fn = `${fn}Block`;
    for (let n = 2; taken.has(fn); n += 1) fn = `${componentName(title)}${n}`;
    taken.add(fn);
    return fn;
  };
  // A component set is one function: its variant properties and component properties are its props.
  for (const set of ctx.model.sets) {
    if (!set.id || !set.variants.length) continue;
    ctx.locals.set(set.id, { id: set.id, fn: fnName(set.name), name: set.name, set, properties: set.properties, variants: set.variants });
  }
  for (const main of ctx.model.mains) {
    if (!main.id || !main.root || main.set) continue;
    ctx.locals.set(main.id, { id: main.id, fn: fnName(main.name), root: main.root, name: main.name, properties: main.properties });
  }
  // Instance overrides no component property carries: props of the component's function (overrideProps), named before
  // the frames are written (their instances pass them).
  ctx.overrideProps = overrideProps(ctx);
  for (const [localId, entries] of ctx.overrideProps) {
    const local = ctx.locals.get(localId);
    if (!local) continue;
    const used = new Set([...(local.set?.axes ?? []).map((axis) => propIdentifier(axis.name)), ...local.properties.map((property) => propIdentifier(property.name))]);
    for (const entry of entries.values()) {
      let ident = propIdentifier(entry.words);
      for (let n = 2; used.has(ident); n += 1) ident = `${propIdentifier(entry.words)}${n}`;
      used.add(ident);
      entry.ident = ident;
    }
  }
  const ids = [...new Set(screens.map((node) => String(literalOf(node, "id"))))];
  const states = [...new Set(screens.map((node) => literalOf(node, "state")).filter((state) => typeof state === "string"))];
  const hasMock = page.mock && Object.keys(page.mock).length > 0;
  const body = "      ";

  // Each screen id: its state variants first, then its default; one id needs no branch.
  const many = ids.length > 1;
  const branches = ids.map((id) => {
    const nodes = screens.filter((node) => String(literalOf(node, "id")) === id);
    const variants = nodes.filter((node) => typeof literalOf(node, "state") === "string");
    const plain = nodes.find((node) => literalOf(node, "state") === undefined) ?? nodes[0];
    return { id, title: String(literalOf(plain, "title") ?? id), device: literalOf(plain, "device") ?? "desktop", canvas: literalOf(plain, "canvas") ?? "default", surface: literalOf(plain, "surface"), variants, plain };
  });
  /** A screen's content at `indent`: a chain over its state variants (`state === "empty" ? (…) : (…)`) or the content. */
  const branchCode = (branch, indent) => {
    ctx.frame = `screen:${branch.id}`;
    if (!branch.variants.length) return screenContent(branch.plain, ctx, indent);
    const inner = indent + UNIT;
    const tests = branch.variants.map((node) => {
      ctx.frame = `screen:${branch.id}:${literalOf(node, "state")}`;
      return `${`state === ${json(literalOf(node, "state"))}`} ? (\n${inner}${screenContent(node, ctx, inner)}\n${indent}) : `;
    });
    ctx.frame = `screen:${branch.id}`;
    return `${tests.join("")}(\n${inner}${screenContent(branch.plain, ctx, inner)}\n${indent})`;
  };
  if (many) ctx.uses.add("screens");
  const overlayCode = overlays.map((node) => {
    const id = String(literalOf(node, "id"));
    ctx.frame = `overlay:${id}`;
    const root = node.children.find((child) => child.kind === "element");
    if (!root) return null;
    ctx.uses.add("overlay");
    const props = { ...root.props };
    delete props.open;
    delete props.defaultOpen;
    if (opensItself(root.name)) return `${body}{/* Overlay "${id}" */}\n${body}${elementCode({ ...root, props }, ctx, body, [["open", `overlay === ${json(id)}`], ["onOpenChange", "(open: boolean) => { if (!open) setOverlay(null); }"]])}`;
    // Any other layer: shown while the overlay is open, where the design places it (the developer positions it).
    const position = String(literalOf(node, "position") ?? "center").replace("-", " ");
    const closes = literalOf(node, "closeOnOutside") !== false;
    const dim = literalOf(node, "background") === true;
    // Manual (Figma's, by its trigger): next to the layer that opens it, as a popover.
    const where = position === "manual" ? "next to the layer that opens it (anchor it, as a Popover's anchorRef)" : `at the ${position} of the screen`;
    ctx.handlers.push(`Overlay "${id}" (<${root.name}>): show it ${where}${dim ? " over a dimmed screen (Background/Overlay)" : ""}${closes ? "; a press outside closes it" : ""}`);
    const inner = body + UNIT;
    return `${body}{/* Overlay "${id}" · ${position}${dim ? " · dims the screen" : ""}${closes ? " · closes on an outside press" : ""} */}\n${body}{overlay === ${json(id)} && (\n${inner}${elementCode({ ...root, props }, ctx, inner)}\n${body})}`;
  }).filter(Boolean);

  // After delay (a Screen's onDelay): once that screen shows, its action runs when the delay is over.
  const delayEffects = screens.flatMap((node) => {
    const value = node.props.onDelay;
    if (value?.kind !== "proto") return [];
    const id = String(literalOf(node, "id"));
    const state = literalOf(node, "state");
    ctx.frame = `screen:${id}${typeof state === "string" ? `:${state}` : ""}`;
    const handler = protoCode(value, ctx, `Screen "${id}" after its delay`);
    const options = value.args[value.action === "close" || value.action === "back" ? 0 : 1];
    const delay = options && typeof options === "object" && Number.isFinite(options.delay) ? options.delay : 800;
    const tests = [...(many ? [`screen !== ${json(id)}`] : []), ...(typeof state === "string" ? [`state !== ${json(state)}`] : [])];
    const deps = [...(many ? ["screen"] : []), ...(typeof state === "string" ? ["state"] : [])];
    ctx.uses.add("effect");
    return [
      `  // After delay: ${delay} ms on Screen "${id}"${typeof state === "string" ? ` (${state})` : ""}.`,
      "  useEffect(() => {",
      ...(tests.length ? [`    if (${tests.join(" || ")}) return undefined;`] : []),
      `    const timer = setTimeout(${handler}, ${delay});`,
      "    return () => clearTimeout(timer);",
      `  }, [${deps.join(", ")}]);`,
    ];
  });

  const screenLines = branches.flatMap((branch) => {
    // A Screen on another background layer says so: the app's page (AppShell canvas, or its own) sets it.
    // A drawn frame's fill (Layout FrameFill, user 2026-11-11): the app's page or a Box around it paints it.
    const fill = typeof branch.surface === "string" ? ` · fill ${branch.surface} (Box surface="${branch.surface}")` : "";
    const comment = `${body}{/* Screen "${branch.id}" · ${branch.title} · ${branch.device}${branch.canvas === "default" ? "" : ` · canvas ${branch.canvas} (Background/Canvas/${branch.canvas === "alt" ? "Alt" : "Flat"})`}${fill} */}`;
    const inner = `${body}${UNIT}`;
    if (!many) return [comment, branch.variants.length ? `${body}{${branchCode(branch, body)}}` : `${body}${branchCode(branch, body)}`];
    return [comment, `${body}{screen === ${json(branch.id)} && (\n${inner}${branchCode(branch, inner)}\n${body})}`];
  });

  // The tab bars' More sheets (withMoreSheet): one per sheet, on the screens whose bar opens it.
  const bySheet = new Map();
  for (const [id, sheet] of ctx.moreSheets) {
    ctx.frame = `screen:${id}`;
    const code = elementCode(sheet, ctx, many ? body + UNIT : body, [["open", "moreOpen"], ["onOpenChange", "setMoreOpen"]]);
    bySheet.set(code, [...(bySheet.get(code) ?? []), id]);
  }
  const moreLines = [...bySheet].flatMap(([code, on]) => [
    `${body}{/* More: the tab bar's other destinations (component-usage-rules §17) */}`,
    many ? `${body}{(${on.map((id) => `screen === ${json(id)}`).join(" || ")}) && (\n${body}${UNIT}${code}\n${body})}` : `${body}${code}`,
  ]);

  // Each main component the page draws, as a function (its layers once; every instance calls it). A main can hold
  // instances of another: until no new one shows up.
  const localLines = [];
  const written = new Set();
  for (let pending = [...ctx.localUsed]; pending.length; pending = [...ctx.localUsed].filter((id) => !written.has(id))) {
    for (const id of pending) {
      written.add(id);
      const local = ctx.locals.get(id);
      if (!local) continue;
      ctx.frame = `component:${id}`;
      // Its props: the set's variant properties (each its values), then the component properties with their defaults.
      const axes = local.set ? local.set.axes : [];
      const properties = local.properties.filter((property) => property.type !== "slot");
      const slotProperties = local.properties.filter((property) => property.type === "slot");
      ctx.bindings = new Map(properties.map((property) => [property.name, propIdentifier(property.name)]));
      ctx.slotBindings = new Map(slotProperties.map((property) => [property.name, propIdentifier(property.name)]));
      if (slotProperties.length) ctx.uses.add("reactNode");
      const params = [
        ...axes.map((axis) => [propIdentifier(axis.name), json(axis.values[0]), axis.values.map(json).join(" | ")]),
        ...properties.map((property) => [propIdentifier(property.name), json(property.default ?? (property.type === "boolean" ? false : "")), property.type === "boolean" ? "boolean" : "string"]),
        // A slot: the layers an instance puts there (its main's own when it gives none).
        ...slotProperties.map((property) => [propIdentifier(property.name), null, "ReactNode"]),
      ];
      // Instance overrides as props (overrideProps): optional; the main's own value applies where none is passed.
      const generated = ctx.overrideProps.get(id) ?? new Map();
      for (const entry of generated.values()) params.push([entry.ident, null, entry.type]);
      const signature = params.length ? `{ ${params.map(([key, value]) => (value === null ? key : `${key} = ${value}`)).join(", ")} }: { ${params.map(([key, , type]) => `${key}?: ${type}`).join("; ")} }` : "";
      /** One main's (a variant's) layer paths and each generated prop's read there: `prop ?? <the main's own value>`. */
      const forMain = (main) => {
        const byNode = mainLayerPaths(main, ctx.model);
        const byPath = new Map([...byNode].map(([layer, path]) => [path, layer]));
        ctx.layerPathOf = byNode;
        ctx.generated = new Map([...generated].map(([key, entry]) => {
          const layer = byPath.get(entry.path);
          const fallback = layer ? generatedDefault(entry, layer, ctx) : undefined;
          return [key, { ...entry, read: fallback === undefined ? entry.ident : `${entry.ident} ?? ${json(fallback)}` }];
        }));
      };
      const what = local.set ? "a component set of the design: its instances call it with their variant and properties" : "a component of the design: its instances call it";
      localLines.push(`/** ${local.name.replace(/\*\//g, "* /")} (${what}). */`, `function ${local.fn}(${signature}) {`);
      if (local.set) {
        // One return per variant, the first one last (the values no test matches).
        const [first, ...rest] = local.variants;
        const mainOf = (variant) => ctx.model.mains.find((entry) => entry.id === variant.id) ?? variant;
        for (const main of rest) {
          const test = axes.map((axis) => `${propIdentifier(axis.name)} === ${json(main.variant?.[axis.name] ?? axis.values[0])}`).join(" && ");
          forMain(mainOf(main));
          ctx.atRoot = true;
          localLines.push(`  if (${test}) return (`, `    ${elementCode(main.root, ctx, "    ")}`, "  );");
        }
        forMain(mainOf(first));
        ctx.atRoot = true;
        localLines.push("  return (", `    ${elementCode(first.root, ctx, "    ")}`, "  );", "}", "");
      } else {
        forMain(ctx.model.mains.find((entry) => entry.id === id));
        ctx.atRoot = true;
        localLines.push("  return (", `    ${elementCode(local.root, ctx, "    ")}`, "  );", "}", "");
      }
      ctx.bindings = null;
      ctx.slotBindings = null;
      ctx.layerPathOf = null;
      ctx.generated = null;
    }
  }

  const hasVars = Object.keys(page.vars ?? {}).length > 0 && (ctx.uses.has("varsRead") || ctx.uses.has("varsSet"));
  const usesState = many || overlays.length > 0 || ctx.uses.has("overlay") || ctx.uses.has("navigate") || ctx.uses.has("back") || ctx.uses.has("more") || hasVars;
  const screenType = `${name}Screen`;
  const overlayType = `${name}Overlay`;
  const propsType = `${name}${suffix}Props`;
  const mockType = `${name}Mock`;
  const lines = [];
  lines.push(`// Generated by Zen Studio from ${file ?? `${name}.zen.tsx`}. Edit the design, then export again.`);
  if (locale !== "en-US") lines.push(`// Drawn in ${locale}: render it inside <ZenProvider locale=${json(locale)}> so dates and built-in labels read as in the design.`);
  const typesProps = hasMock && ctx.typed.size > 0;
  const reactHooks = [...(ctx.uses.has("effect") ? ["useEffect"] : []), ...(usesState ? ["useState"] : [])];
  const reactTypes = [...(typesProps ? ["ComponentProps"] : []), ...(ctx.uses.has("reactNode") ? ["ReactNode"] : [])];
  if (reactHooks.length) lines.push(`import { ${[...reactHooks, ...reactTypes.map((type) => `type ${type}`)].join(", ")} } from "react";`);
  else if (reactTypes.length) lines.push(`import type { ${reactTypes.join(", ")} } from "react";`);
  const zen = [...ctx.components, ...(ctx.uses.has("toast") ? ["useToast"] : [])].sort((a, b) => a.localeCompare(b));
  lines.push(`import { ${zen.join(", ")} } from "@zen-ds/react";`);
  for (const entry of ctx.media.values()) lines.push(`import ${entry.name} from "./assets/${entry.file}";`);
  lines.push("");
  if (hasMock) {
    lines.push(`/** The design's sample data: replace it with the app's. */`);
    lines.push(`export type ${mockType} = ${typeOf(page.mock, "", ctx.typed)};`);
    lines.push(`export const mock: ${mockType} = ${dataLiteral(page.mock, "")};`);
    lines.push("");
  }
  if (hasVars) {
    lines.push("/** The design's prototype variables, as each starts: the app keeps them in its own state. */");
    lines.push(`export const startVars = ${dataLiteral(page.vars, "")};`);
    lines.push("");
  }
  lines.push(`export type ${screenType} = ${ids.map((id) => json(id)).join(" | ")};`);
  if (overlays.length) lines.push(`export type ${overlayType} = ${overlays.map((node) => json(String(literalOf(node, "id")))).join(" | ")};`);
  lines.push("");
  const historyState = many || ctx.uses.has("navigate") || ctx.uses.has("back");
  const propLines = [];
  if (historyState) propLines.push(`  /** The screen shown first (default ${json(ids[0])}). */`, `  screen?: ${screenType};`);
  if (states.length) propLines.push(`  /** A screen's state variant, when the design draws one. */`, `  state?: ${states.map((state) => json(state)).join(" | ")};`);
  if (ctx.uses.has("navigate")) propLines.push("  /** TODO(dev): route to that screen in the app (the design switches screens itself). */", `  onNavigate?: (screen: ${screenType}) => void;`);
  if (ctx.uses.has("back")) propLines.push("  /** TODO(dev): leave this page (Back on its first screen). */", "  onBack?: () => void;");
  if (hasMock) propLines.push("  /** The page's data (default: the design's sample data). */", `  data?: ${mockType};`);
  lines.push(propLines.length ? `export type ${propsType} = {\n${propLines.join("\n")}\n};` : `export type ${propsType} = Record<string, never>;`);
  lines.push("");
  lines.push(...localLines);
  if (ctx.handlers.length) {
    lines.push("/*");
    lines.push(" * TODO(dev): the design's interactions, to wire to the app:");
    for (const handler of [...new Set(ctx.handlers)]) lines.push(` * - ${handler}`);
    lines.push(" */");
  }
  const params = [
    ...(historyState ? [`screen: first = ${json(ids[0])}`] : []),
    ...(states.length ? ["state"] : []),
    ...(ctx.uses.has("navigate") ? ["onNavigate"] : []),
    ...(ctx.uses.has("back") ? ["onBack"] : []),
    ...(hasMock ? ["data = mock"] : []),
  ];
  lines.push(`export function ${name}${suffix}(${params.length ? `{ ${params.join(", ")} }: ${propsType}` : `_props: ${propsType}`}) {`);

  // Only what the page uses is declared (apps often build with noUnusedLocals).
  const overlayState = overlays.length > 0 || ctx.uses.has("overlay");
  const readsOverlay = overlayCode.length > 0 || (ctx.uses.has("back") && overlays.length > 0) || (ctx.uses.has("back") && ctx.uses.has("overlay"));
  const readsHistory = many || ctx.uses.has("back");
  const setsHistory = ctx.uses.has("navigate") || ctx.uses.has("back");
  if (historyState && (readsHistory || setsHistory)) {
    lines.push(`  const [${readsHistory ? "history" : ""}${setsHistory ? ", setHistory" : ""}] = useState<${screenType}[]>([first]);`);
    if (many) lines.push("  const screen = history[history.length - 1];");
  }
  if (overlayState) lines.push(`  const [${readsOverlay ? "overlay" : ""}, setOverlay] = useState<${overlays.length ? overlayType : "string"} | null>(null);`);
  if (hasVars) lines.push(`  const [${ctx.uses.has("varsRead") ? "vars" : ""}${ctx.uses.has("varsSet") ? ", setVars" : ""}] = useState(startVars);`);
  if (ctx.uses.has("more")) lines.push("  const [moreOpen, setMoreOpen] = useState(false);");
  if (ctx.uses.has("toast")) lines.push("  const { toast } = useToast();");
  if (ctx.uses.has("navigate")) {
    lines.push(`  const navigate = (next: ${screenType}) => {`, ...(overlayState ? ["    setOverlay(null);"] : []), "    setHistory((stack) => [...stack, next]);", "    onNavigate?.(next);", "  };");
  }
  if (ctx.uses.has("choice")) {
    lines.push("  /** The item a choice control hands over (its value, or the item with its id), as the key of a per-item action. */", "  const choiceKey = (choice: unknown) => String(choice && typeof choice === \"object\" ? (choice as { id?: unknown; value?: unknown }).id ?? (choice as { value?: unknown }).value : choice);");
  }
  if (ctx.uses.has("back")) {
    lines.push("  const back = () => {", ...(overlayState ? ["    if (overlay) { setOverlay(null); return; }"] : []), "    if (history.length > 1) setHistory((stack) => stack.slice(0, -1));", "    else onBack?.();", "  };");
  }
  lines.push(...delayEffects);
  lines.push("  return (");
  lines.push("    <>");
  lines.push(...screenLines);
  lines.push(...moreLines);
  lines.push(...overlayCode);
  lines.push("    </>");
  lines.push("  );");
  lines.push("}");
  lines.push("");
  const code = lines.join("\n");
  return {
    code,
    component: `${name}${suffix}`,
    screens: branches.map((branch) => ({ id: branch.id, title: branch.title, device: branch.device, states: branch.variants.map((node) => literalOf(node, "state")) })),
    overlays: overlays.map((node) => String(literalOf(node, "id"))),
    handlers: [...new Set(ctx.handlers)],
    actions: ctx.actions,
    components: [...ctx.components].sort((a, b) => a.localeCompare(b)),
    dataType: hasMock ? `export type ${mockType} = ${typeOf(page.mock, "", ctx.typed)};` : null,
    media: [...ctx.media.values()],
  };
}
