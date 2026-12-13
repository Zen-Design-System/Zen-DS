// Zen Studio arrange: move or copy a layer to another place in the same file (Figma's drag in auto layout: reorder
// among siblings, drop into another frame, ⌥-drag a copy). docs/research/studio-figma-editing-plan-2026-10-03.md,
// Phase 2. slots.mjs applySlotOp runs it as the slot op "moveTo" (same rules: example pages and templates only, the
// file's hash required, docs chrome and playground slots refused) and hands in its helpers.
//
//   op "moveTo" { parent, before?, after?, copy?, at?, loose? }   on the element that moves (loc/name = that element);
//     `at` { x, y }: it floats there in a frame without auto layout (floatAt); `loose` { id, x, y, width? }: the parent is
//     the builder page's Board and it lands as a layer on the canvas, a <Layer> (Figma's drag out of a frame, 2026-11-20)
//     parent  "<line>:<column>" of the JSX element it goes into (the same parent reorders it)
//     before  "<line>:<column>" of the child it goes in front of (or of an element inside that child: a .map row, a
//             condition's element); after: the child it follows; neither: last
//     copy    true: a copy goes there and the element stays (⌥-drag, ⌘V in the same file); `inserted`, else `moved`
//     replace with copy: the copy takes the place of the child at that loc, which goes (⇧⌘R, paste to replace)
//     slot    with `parent` a page's own instance (<Use>): into what it puts in its main's slot of that name (F7c,
//             slot-fill.mjs), at `index` among the slot's layers or before / after one; pasteCode takes `slot` and
//             `index` on the <Use> the same way. A layer of a slot moves out of it as a child does.
//
//   op "group" { with?, props?, box, kids, component?, flow? }   on one of the layers: they go into one floating Box where the
//     frontmost was, each keeping its place on the canvas (Frame selection and ⌘G on layers of a frame without auto
//     layout); `component` { id, name }: that Box is a new main component's layer (Create component, a page you made)
//
//   op "ungroup" { kids? }   on a Box / Stack / Grid: its layers take its place, keeping theirs (⇧⌘G)
//
//   op "replaceElement" { code, state? }   on the element it replaces (Swap instance: a prop's or slot's component, a layer)
//   op "pasteCode" { code, before?, after?, replace?, at?, vars? }   on the element the code goes into (⌘V from another
//     file or after a cut): `code` is one JSX element; names it reads must exist there, or be Zen components (imported)
//     or `toast`; `inserted` = { loc }. `at` { x, y }: px in the frame without auto layout it lands in (Figma's Paste
//     here, ⌘V at its place): the layers float there (floatAt). `vars` { name: start value }: on a builder page, the
//     prototype variables the code reads, declared when the page lacks them (an Assets template, W-58)
//
// Rules:
// - Only a child of an element or fragment moves (`<X />` or `{<X />}` among children); an element in a prop, a
//   condition, a variable or a .map row's root is refused with where it sits.
// - The destination is a JSX element of the same file that is not the element or inside it; a self-closing one opens
//   (layout primitives, Card, Form parts and host tags only).
// - Every name the element reads must mean the same at its new place (the same parameter, variable, import or global):
//   a .map row's `item` cannot leave its row, a state of one example cannot go to another. Names declared inside the
//   element itself (a handler's parameters) do not count.
// - The element keeps its code (re-indented where it lands) and detach's `zen-detached` marker above it; the old place
//   is tidied as removeElement does (a parent that needs children keeps its only child).

import cloning from "../../src/platform/studio/cloning.json" with { type: "json" };
import { parseExpression } from "@babel/parser";
import { applyEdits, applyOps, findElement, jsxName, parseLoc, parseSource } from "./jsx-source.mjs";
import { layerCode } from "./dialect.mjs";
import { UNIT, indentAt, pathTo, piece } from "./source-helpers.mjs";
import { declaresSlot, shownMain, slotItemOf, slotLayerOf, slotRemoval, slotWrite } from "./slot-fill.mjs";

/** Self-closing elements a layer can be dropped into (they open: `<Stack />` → `<Stack>…</Stack>`). */
// A builder page's Screen opens too (Figma: an empty frame takes the layers drawn or dropped into it).
const OPENABLE = new Set(["Stack", "Grid", "Box", "Container", "Card", "Form", "FormFieldset", "FormActions", "Screen"]);
/** Host tags that never hold children. */
const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
/** Parents whose text content a block element would break (a <div> inside a <p>, a <button>, a link…). */
const TEXT_PARENTS = new Set(["p", "span", "a", "button", "label", "strong", "em", "small", "b", "i", "code", "h1", "h2", "h3", "h4", "h5", "h6", "Text", "Heading", "Link", "Button", "Badge", "Tag", "Chip"]);
/** Elements that render a block box (Zen layout and surfaces, block host tags). */
const BLOCKS = new Set(["Stack", "Grid", "Box", "Container", "Card", "Form", "FormFieldset", "FormActions", "List", "ListItem", "Table", "Divider", "EmptyState", "InlineMessage", "DescriptionList", "Metric", "MetricCard", "div", "section", "article", "aside", "header", "footer", "main", "nav", "ul", "ol", "li", "table", "form", "fieldset", "figure", "p", "h1", "h2", "h3", "h4", "h5", "h6"]);
const lastSegment = (value) => value.slice(value.lastIndexOf(".") + 1);
/** The components a builder page's Screen holds in a bar prop (topNavigation, bottomNavigation), by their bar. */
const SCREEN_BARS = { TopNavigation: "top", BottomNavigation: "bottom" };
/**
 * Whether `path` (to an element, itself included) is inside a builder page's Screen: its nearest Screen / Overlay is a
 * Screen. Anything that goes into an element there is content, also in a prop's element (a Sidebar row); a Screen's own
 * bar takes its component through the prop (insertChild `prop`), which is not asked.
 */
export function inScreenContent(path) {
  for (let k = path.length - 1; k >= 0; k -= 1) {
    const node = path[k];
    if (node?.type !== "JSXElement") continue;
    const name = jsxName(node.openingElement.name);
    if (name === "Screen") return true;
    if (name === "Overlay" || name === "Board") return false;
  }
  return false;
}

/**
 * Elements a component clones or checks by type (src/platform/studio/cloning.json, the list op wrap reads too): one cannot
 * leave such a parent, or land in one, as a move would change what that parent clones.
 */
function clonedPlace(h, element, nodePath, holderAt, parent, copy) {
  const name = lastSegment(jsxName(element.openingElement.name));
  const verb = copy ? "copied" : "moved";
  const anywhere = Object.values(cloning.parents).find((entry) => entry.anywhere === true && Array.isArray(entry.only) && entry.only.includes(name));
  if (anywhere) h.refuse(anywhere.reason.replaceAll("{element}", `<${name}>`));
  // The element it is a child of now (through fragments).
  let k = holderAt;
  while (k > 0 && (nodePath[k].type === "JSXFragment" || nodePath[k].type === "JSXExpressionContainer")) k -= 1;
  const owner = nodePath[k]?.type === "JSXElement" ? lastSegment(jsxName(nodePath[k].openingElement.name)) : null;
  const from = owner ? cloning.parents[owner] : null;
  if (from && !Array.isArray(from.only) && !copy) h.refuse(`<${name}> is the child <${owner}> clones; ${verb === "moved" ? "move" : "copy"} the <${owner}> instead.`);
  const into = cloning.parents[lastSegment(jsxName(parent.openingElement.name))];
  if (into) {
    const target = lastSegment(jsxName(parent.openingElement.name));
    if (!Array.isArray(into.only)) h.refuse(`<${target}> takes one child, which it clones; drop beside it instead.`);
    if (!into.only.includes(name)) h.refuse(`<${target}> holds ${into.only.map((only) => `<${only}>`).join(", ")} only; drop <${name}> beside it instead.`);
  }
}

/** AST keys that never hold code a name could be read in. */
const SKIP_KEYS = new Set(["loc", "start", "end", "extra", "range", "leadingComments", "trailingComments", "innerComments", "typeAnnotation", "returnType", "typeParameters", "typeArguments", "predicate"]);

function visit(node, parent, key, callback) {
  if (!node || typeof node.type !== "string") return;
  callback(node, parent, key);
  for (const name of Object.keys(node)) {
    if (SKIP_KEYS.has(name)) continue;
    const value = node[name];
    if (Array.isArray(value)) value.forEach((child) => visit(child, node, name, callback));
    else if (value && typeof value.type === "string") visit(value, node, name, callback);
  }
}

/** Is this Identifier / JSXIdentifier read as a name (not a property, key, attribute or declaration)? */
function isReference(node, parent, key) {
  if (node.type === "JSXIdentifier") {
    // <Card>, <Layout.Stack> (its object): a component; lower-case tags and attribute names are not names.
    if ((parent.type === "JSXOpeningElement" || parent.type === "JSXClosingElement") && key === "name") return /^[A-Z]/.test(node.name);
    return parent.type === "JSXMemberExpression" && key === "object";
  }
  if (node.type !== "Identifier") return false;
  if ((parent.type === "MemberExpression" || parent.type === "OptionalMemberExpression") && key === "property" && !parent.computed) return false;
  if ((parent.type === "ObjectProperty" || parent.type === "ObjectMethod" || parent.type === "ClassProperty" || parent.type === "ClassMethod") && key === "key" && !parent.computed) return false;
  if (parent.type === "LabeledStatement" || parent.type === "BreakStatement" || parent.type === "ContinueStatement") return false;
  // `import.meta` (a picture the repo holds: `new URL("…", import.meta.url).href`) reads no name.
  if (parent.type === "MetaProperty") return false;
  if (parent.type?.startsWith("TS")) return false;
  return true;
}

/** The names the element reads from outside itself (a handler's parameters and local variables left out). */
function freeNames(element, patternNames, functionTypes) {
  const declared = new Set();
  const used = new Set();
  visit(element, null, null, (node, parent) => {
    if (functionTypes.has(node.type)) node.params.forEach((param) => patternNames(param, declared));
    if (node.type === "VariableDeclarator") patternNames(node.id, declared);
    if (node.type === "CatchClause" && node.param) patternNames(node.param, declared);
    if ((node.type === "FunctionDeclaration" || node.type === "ClassDeclaration") && node.id) declared.add(node.id.name);
    void parent;
  });
  visit(element, null, null, (node, parent, key) => {
    if (!parent || !isReference(node, parent, key)) return;
    // A declaration's own name (a parameter, a declarator id) is not a read.
    if (parent.type === "VariableDeclarator" && key === "id") return;
    if (functionTypes.has(parent.type) && (key === "params" || key === "id")) return;
    if (!declared.has(node.name)) used.add(node.name);
  });
  return used;
}

const sameBinding = (a, b) => {
  if (!a || !b) return a === b;
  if (a.declarator || b.declarator) return a.declarator === b.declarator;
  if (a.param || b.param) return a.param === b.param;
  return a.what === b.what;
};

/**
 * The plan for op moveTo (see the header). `h`: slots.mjs helpers { refuse, removal, insertIntoContainer,
 * expandSelfClosing, slotEntries, holderOf, guard, bindingOf, detachMarker, patternNames, TS_WRAPPERS, FUNCTION_TYPES,
 * WHERE, isMapCall }.
 */
export function moveToPlan(ctx, nodePath, op, h, focusOn = null) {
  const { text, ast, element } = ctx;
  const name = jsxName(element.openingElement.name);
  const what = `<${name}>`;
  const copy = op.copy === true;
  // A main component's root moves with its <Component>, as Figma moves the main component: moved out alone it would
  // leave the <Component> empty, which the page refuses (user 2026-11-23: "vẫn chưa kéo component gốc ra khỏi frame
  // được"). A variant stays in its set; a copy stays a copy of the layer.
  const main = copy ? null : mainOfRoot(nodePath, element);
  // The selection stays on the root: the canvas draws the <Component> as it (renderPage), with no element of its own.
  if (main) return moveToPlan({ ...ctx, element: main.element }, nodePath.slice(0, main.at + 1), op, h, name);
  if (op.copy !== undefined && typeof op.copy !== "boolean") h.refuse("`copy` must be true or false");
  if (typeof op.parent !== "string" || !parseLoc(op.parent)) h.refuse('moveTo needs `parent`: the "<line>:<column>" of the element it goes into');

  // Where the element sits now: among an element's or a fragment's children (`<X />`, `{<X />}`, or the `{…}` whose
  // condition or .map shows it: that block goes with it, as Figma moves a layer with what holds it; user, 2026-10-09).
  let i = nodePath.length - 1;
  while (i > 0 && h.TS_WRAPPERS.has(nodePath[i - 1].type)) i -= 1;
  let unit = nodePath[i];
  let holderAt = i - 1;
  let unitAt = h.childUnitAt(nodePath, nodePath.length - 1);
  // A const's JSX that a `{…}` child shows (`{summary}`, `{phone ? card : null}`): that `{…}` goes (the const stays where it is written).
  const shown = unitAt < 0 ? h.constChildUse(ctx, nodePath) : null;
  const path = shown ? shown.path : nodePath;
  if (shown) unitAt = shown.at;
  if (unitAt >= 0) {
    unit = path[unitAt];
    holderAt = unitAt - 1;
  }
  // A block of code (a condition, a .map, a const's `{name}`) moves as written; `{<X />}` and `<X />` move as the element.
  const block = Boolean(shown) || (unit.type === "JSXExpressionContainer" && unit.expression !== element && !(h.TS_WRAPPERS.has(unit.expression?.type) && unit.expression.expression === element));
  const moving = block ? unit : element;
  const holder = path[holderAt];
  // A layer of an instance's slot content (F7c): `slots={{ Content: <X /> }}` holds it as a value, as a child it moves.
  const inSlot = block || shown ? null : slotItemOf(nodePath);
  if (holder?.type !== "JSXElement" && holder?.type !== "JSXFragment" && !inSlot) {
    const fn = h.FUNCTION_TYPES.has(holder?.type) ? holder : holder?.type === "ReturnStatement" ? nodePath.findLast((node, k) => k < i - 1 && h.FUNCTION_TYPES.has(node.type)) : null;
    const owner = fn ? nodePath[nodePath.indexOf(fn) - 1] : null;
    if (fn && h.isMapCall(owner) && owner.arguments[0] === fn) h.refuse(`${what} is the row of a .map list; reorder the rows in its data.`);
    const where = holder?.type === "JSXAttribute" || (holder?.type === "JSXExpressionContainer" && nodePath[i - 2]?.type === "JSXAttribute") ? "a prop" : h.WHERE[holder?.type] ?? "code the Studio does not restructure";
    h.refuse(`${what} sits in ${where}; only an element's children can be ${copy ? "copied" : "moved"} by dragging. Edit it in the code.`);
  }

  // The destination.
  if (op.replace !== undefined && op.replace !== null && !copy) h.refuse("`replace` needs `copy`: the copy takes the replaced layer's place");
  const { parent, parentName, parentPath } = destination(ctx, h, op.parent);
  if (moving.start <= parent.start && parent.end <= moving.end) h.refuse(`${what} cannot go inside itself.`);
  clonedPlace(h, element, path, holderAt, parent, copy);
  // Into an instance's slot (F7c): the instance's `slots` is written again, with the layer at its place.
  const slot = op.slot !== undefined ? slotTarget(ctx, h, parent, op, [name], parentPath) : null;
  if (!slot) landing(h, name, parent, parentName, ctx, parentPath);
  const { entries, at, replaced } = slot ? { entries: [], at: 0, replaced: null } : positionIn(ctx, h, parent, parentName, op);
  if (replaced && replaced.start <= element.start && element.end <= replaced.end) h.refuse(`${what} is inside the layer it would replace; paste it elsewhere.`);
  if (!copy) {
    const own = slot ? -1 : entries.findIndex((entry) => entry.node === unit || entry.node === element);
    if (own >= 0 && (at === own || at === own + 1)) h.refuse(`${what} is already there.`);
  } else {
    const key = element.openingElement.attributes.find((attr) => attr.type === "JSXAttribute" && jsxName(attr.name) === "key");
    // A copied .map keeps its keys inside its own list; a copied element would repeat its key among its siblings.
    if (key && !(block && h.isMapCall(unit.expression))) h.refuse(`${what} has a key; a copy would repeat it. Edit it in the code.`);
  }

  // Every name it reads means the same thing where it lands.
  for (const used of freeNames(moving, h.patternNames, h.FUNCTION_TYPES)) {
    const here = h.bindingOf(path, used);
    const there = h.bindingOf(parentPath, used);
    if (!sameBinding(here, there)) {
      h.refuse(`${what} uses \`${used}\` (${here?.what ?? "a global"}), which ${there ? "is something else" : "does not exist"} inside <${parentName}>; ${copy ? "copy" : "move"} it in the code.`);
    }
  }
  if (slot) return slotMovePlan(ctx, h, { op, slot, copy, element, name, what, moving, path, at: block ? unitAt : nodePath.length - 1, inSlot });

  // The code that goes (with detach's marker above it), placed like an inserted element: floated at `at` in a frame
  // without auto layout, or a layer on the canvas (`loose`, the Board its parent: Figma's drag out of every frame).
  const marker = holder.type === "ObjectProperty" ? null : h.detachMarker(holder, unit);
  const start = marker && /^\s*$/.test(text.slice(marker.end, unit.start)) ? marker.start : moving.start;
  const part = op.at !== undefined || op.loose !== undefined ? reshaped(text, moving, op, parentName, block, h) : piece(text, moving, start, moving.end);
  // A Box that only placed its layer gives it up on the canvas: the new place is that layer's.
  const landed = focusOn ?? (op.loose !== undefined ? /<Layer\b[^>]*>\s*<([\w.]+)/.exec(part.src)?.[1] ?? name : name);
  const { edit, placed, within } = place(ctx, h, parent, entries, at, { part, name: landed }, landed);
  if (op.loose !== undefined) placed.edits.push(...h.builderImportEdits(ctx.ast, ctx.text, ctx.eol, ["Layer"]));
  const removed = copy ? [] : leaving(ctx, h, { inSlot, path, at: block ? unitAt : nodePath.length - 1, what });
  // A const's `{name}`: the element stays where the const writes it; an empty edit there gives its loc.
  const stay = shown ? { start: element.start, end: element.start, text: "" } : null;
  for (const gone of removed) {
    if (gone.start < edit.start && edit.start < gone.end) h.refuse(`${what} cannot be dropped there (inside the code it leaves).`);
  }
  if (replaced) removed.push(...replacing(ctx, h, replaced));
  if (replaced) removed.push(...tidyImports(ctx, h, [...removed, ...placed.edits], []));
  // Floated at `at` inside a Box of its own, it needs Box; out of a Box onto the canvas, Box may go unused.
  else if (op.at !== undefined || op.loose !== undefined) removed.push(...tidyImports(ctx, h, [...removed, ...placed.edits], /^<Box\b/.test(part.src) && name !== "Box" ? ["Box"] : []));
  return {
    edits: stay ? [...removed, ...placed.edits, stay] : [...removed, ...placed.edits],
    focus: stay ? { edit: stay, within: 0, name } : { edit, within, name: landed },
    answer: copy ? "inserted" : "moved",
    snippet: () => ({ reason: `a ${copy ? (replaced ? "paste" : "copy") : "move"} is not copied into the example snippet; update it by hand (${what})` }),
  };
}

/**
 * moveTo's `at` / `loose`: the moving element's code floated at `at` px (floatAt) or as a <Layer> on the Board (its
 * place in its frame dropped: looseLayers), as a piece at the left margin.
 */
function reshaped(text, moving, op, parentName, block, h) {
  if (block) h.refuse("A list or a condition moves as written: drag it in its frame");
  const number = (value) => typeof value === "number" && Number.isFinite(value);
  const raw = (() => { const own = piece(text, moving); return own.src.split("\n").map((line, index) => (index && line.startsWith(own.base) ? line.slice(own.base.length) : line)).join("\n"); })();
  if (op.loose !== undefined) {
    const loose = op.loose;
    if (parentName !== "Board") h.refuse("`loose` puts a layer on the Board: send the Board as `parent`");
    if (!loose || typeof loose.id !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(loose.id) || !number(loose.x) || !number(loose.y) || (loose.width !== undefined && !(number(loose.width) && loose.width > 0))) h.refuse("`loose` is { id, x, y, width? }: the new Layer's id and place on the board");
    const [only] = looseLayers(raw);
    return { src: layerCode({ id: loose.id, x: loose.x, y: loose.y, width: loose.width, content: only.code }), base: "", protect: new Set() };
  }
  if (!op.at || !number(op.at.x) || !number(op.at.y)) h.refuse("`at` is { x, y }: px in the frame it floats in");
  return { src: floatAt(raw, { x: Math.round(op.at.x), y: Math.round(op.at.y) }), base: "", protect: new Set() };
}

/**
 * The edits that take a moved layer from where it is: its slot's entry when it is the only layer an instance puts in
 * that slot (F7c, slot-fill.mjs), else as removeElement takes it.
 */
function leaving(ctx, h, { inSlot, path, at, what }) {
  const gone = inSlot ? slotRemoval(ctx, inSlot) : null;
  return gone ? [gone] : h.removal(ctx, path, at, what).edits;
}

/**
 * moveTo with `slot` (F7c): the layer goes into what the instance at `parent` puts in its main's slot, one edit of its
 * `slots`; from its own slots it changes place there, from elsewhere it leaves as any move takes it.
 */
function slotMovePlan(ctx, h, { op, slot, copy, element, name, what, moving, path, at, inSlot }) {
  const own = !copy && inSlot && inSlot.use === slot.use ? { name: inSlot.name, index: inSlot.index } : null;
  const removals = copy || own ? [] : leaving(ctx, h, { inSlot, path, at, what });
  const code = { part: piece(ctx.text, moving), name, count: 1, element: moving === element };
  const { edit, within, folded } = slotWrite(ctx, h, { use: slot.use, name: op.slot, place: op, code, own, removals });
  const rest = removals.filter((gone) => !folded.includes(gone));
  for (const gone of rest) {
    if (gone.start < edit.start && edit.start < gone.end) h.refuse(`${what} cannot be dropped there (inside the code it leaves).`);
  }
  return {
    edits: [...rest, edit],
    focus: { edit, within, name },
    answer: copy ? "inserted" : "moved",
    snippet: () => ({ reason: `a ${copy ? "copy" : "move"} is not copied into the example snippet; update it by hand (${what})` }),
  };
}

/** pasteCode with `slot` (F7c): the instance's `slots` written with the new layers, as `place` answers. */
function slotPlaced(ctx, h, slot, op, code) {
  const { edit, within } = slotWrite(ctx, h, { use: slot.use, name: op.slot, place: op, code });
  return { edit, placed: { edits: [edit] }, within };
}

/**
 * The slot `op.slot` of the page's own instance `use` that layers named `names` go into (F7c): its main has that slot
 * property and a layer bound to it, which takes them as it takes a drop (childRefusal).
 */
function slotTarget(ctx, h, use, op, names, usePath) {
  if (typeof op.slot !== "string" || !op.slot) h.refuse("`slot` must be the name of one of the instance's slots");
  if (op.replace !== undefined && op.replace !== null) h.refuse("`replace` does not go with `slot`");
  const useName = jsxName(use.openingElement.name);
  if (useName !== "Use") h.refuse(`\`slot\` goes with an instance of the page's own component (<Use>), not <${useName}>`);
  // An instance of another page's component (`page`, Libraries' project components): this page cannot read its slots.
  if (use.openingElement.attributes.some((attr) => attr.type === "JSXAttribute" && attr.name?.name === "page")) h.refuse("Its main is on another page: slots take drops on this page's components (⌥⌘B detaches it)");
  const shown = shownMain(ctx.ast, use);
  if (!shown) h.refuse("The instance names no component of this page");
  if (!declaresSlot(shown.owner, op.slot)) h.refuse(`${shown.name} has no slot ${op.slot}`);
  const layer = slotLayerOf(shown.main, op.slot);
  if (!layer) h.refuse(`${shown.name} binds no layer to its slot ${op.slot}`);
  const layerName = jsxName(layer.openingElement.name);
  for (const name of names) {
    const refusal = childRefusal(name, layerName, { screenContent: h.LOCAL_PAGE.test(ctx.file ?? "") && inScreenContent(usePath), parentHasChildren: true });
    if (refusal) h.refuse(refusal);
  }
  return { use, layerName };
}

/* ── shared by moveTo and pasteCode ──────────────────────────────────────────────────────────────────────────────── */

/** The element at `loc` that something goes into, checked like an insert (docs chrome, playground slots). */
function destination(ctx, h, loc) {
  if (typeof loc !== "string" || !parseLoc(loc)) h.refuse('Send `parent`: the "<line>:<column>" of the element it goes into');
  const parent = findElement(ctx.ast, parseLoc(loc));
  if (!parent) h.refuse(`No element starts at ${loc}; select the layer again`, "stale");
  const parentPath = pathTo(ctx.ast.program, parent);
  if (!parentPath) h.refuse("The destination is not in the file's tree", "not-found");
  h.guard({ ...ctx, element: parent }, parentPath, "insertChild");
  return { parent, parentName: jsxName(parent.openingElement.name), parentPath };
}

/**
 * Why an element named `name` cannot be a child of `parentName` whatever the place: a cloning parent that takes other
 * children, or a block in a parent that holds text. Null when it can. insertChild asks too (slots.mjs insertPlan), so a
 * click, the MCP and a drag agree (tools/studio/dnd-matrix.mjs).
 */
export function childRefusal(name, parentName, { screenContent = false, parentHasChildren = false } = {}) {
  const target = lastSegment(parentName);
  // A builder page's Top / Bottom Navigation is its Screen's bar (Screen topNavigation / bottomNavigation): never content.
  const bar = screenContent ? SCREEN_BARS[lastSegment(name)] : null;
  if (bar) return `<${name}> is the Screen's ${bar} bar: drop it on the ${bar} of the Screen, not into its content.`;
  // An App shell is a whole page (a Screen's master layout): it goes on a Screen, never inside a layer of one.
  if (screenContent && lastSegment(name) === "AppShell" && (target !== "Screen" || parentHasChildren)) return target === "Screen" ? "<AppShell> is a whole page: drop it on an empty Screen." : `<AppShell> is a whole page: drop it on an empty Screen, not inside <${parentName}>.`;
  // A layer on the canvas (<Layer>, user 2026-11-20) is one layer: another goes on the canvas as a layer of its own.
  if (target === "Layer" && parentHasChildren) return "A layer on the canvas stands alone: put the other one on the canvas or in a frame.";
  const into = cloning.parents[target];
  if (into) {
    if (!Array.isArray(into.only)) return `<${target}> takes one child, which it clones; drop beside it instead.`;
    if (!into.only.includes(lastSegment(name))) return `<${target}> holds ${into.only.map((only) => `<${only}>`).join(", ")} only; drop <${name}> beside it instead.`;
  }
  if (TEXT_PARENTS.has(target) && BLOCKS.has(lastSegment(name))) return `<${parentName}> holds text; <${name}> would put a block inside it. Drop it beside <${parentName}> instead.`;
  return null;
}

/** Whether an element named `name` may land in `parent` (cloning parents, text, a self-closing tag that cannot open). */
/** Whether `element` holds an element among its children (not text, not props). */
export const holdsElements = (element) => !element.openingElement.selfClosing && element.children.some((child) => child.type === "JSXElement" || (child.type === "JSXExpressionContainer" && child.expression.type !== "JSXEmptyExpression"));

function landing(h, name, parent, parentName, ctx, parentPath) {
  const refusal = childRefusal(name, parentName, { screenContent: h.LOCAL_PAGE.test(ctx?.file ?? "") && Boolean(parentPath) && inScreenContent(parentPath), parentHasChildren: holdsElements(parent) });
  if (refusal) h.refuse(refusal);
  if (parent.openingElement.selfClosing && !(OPENABLE.has(parentName) || (/^[a-z]/.test(parentName) && !VOID_TAGS.has(parentName)))) {
    h.refuse(`<${parentName}> has no children to drop into; drop beside it instead.`);
  }
}

/**
 * Where among `parent`'s children: `before` / `after` / `replace` name a child (its loc, or an element inside it: a
 * .map row, a condition's element); none = last. `replaced` = the element `replace` names.
 */
function positionIn(ctx, h, parent, parentName, op) {
  for (const side of ["before", "after", "replace"]) {
    if (op[side] !== undefined && op[side] !== null && (typeof op[side] !== "string" || !parseLoc(op[side]))) h.refuse(`\`${side}\` must be a "<line>:<column>" of a child element`);
  }
  if ([op.before, op.after, op.replace].filter(Boolean).length > 1) h.refuse("Send one of `before`, `after` or `replace`");
  const entries = parent.openingElement.selfClosing ? [] : h.slotEntries(parent, ctx.text);
  const indexOfLoc = (loc) => {
    const direct = entries.findIndex((entry) => entry.child.kind === "element" && entry.child.loc === loc);
    if (direct >= 0) return direct;
    const inner = findElement(ctx.ast, parseLoc(loc));
    return inner ? entries.findIndex((entry) => entry.node.start <= inner.start && inner.end <= entry.node.end) : -1;
  };
  const named = op.before ?? op.after ?? op.replace;
  if (!named) return { entries, at: entries.length, replaced: null };
  const k = indexOfLoc(named);
  if (k < 0) h.refuse(`<${parentName}> has no child at ${named}; select the layer again`, "stale");
  const replaced = op.replace ? findElement(ctx.ast, parseLoc(op.replace)) : null;
  return { entries, at: op.after ? k + 1 : k, replaced };
}

/** The insert edit of `code` at `at` (in front of a detached element's marker too); `within` = its opening tag. */
function place(ctx, h, parent, entries, at, code, name) {
  const { text } = ctx;
  const placed = parent.openingElement.selfClosing ? h.expandSelfClosing(ctx, parent, code) : h.insertIntoContainer(ctx, parent, at, code);
  const edit = placed.edits[0];
  const next = at < entries.length ? entries[at].node : null;
  const nextMarker = next ? h.detachMarker(h.holderOf(parent, next), next) : null;
  const lineStart = (offset) => text.lastIndexOf("\n", offset - 1) + 1;
  if (nextMarker && edit.start === edit.end && edit.start === lineStart(next.start) && /^\s*$/.test(text.slice(nextMarker.end, next.start))) {
    edit.start = lineStart(nextMarker.start);
    edit.end = edit.start;
  }
  const within = Math.max(placed.focus.within, edit.text.indexOf(`<${name}`, placed.focus.within));
  return { edit, placed, within };
}

/** The removal of the element a paste replaces (as removeElement writes it). */
function replacing(ctx, h, replaced) {
  const path = pathTo(ctx.ast.program, replaced);
  if (!path) h.refuse("The replaced layer is not in the file's tree", "not-found");
  return h.removal(ctx, path, path.length - 1, `<${jsxName(replaced.openingElement.name)}>`).edits;
}

/** Import edits: the Zen components `needed` join, the ones `edits` leave unused go (one importChanges call). */
function tidyImports(ctx, h, edits, needed) {
  const without = parseSource(applyEdits(ctx.text, edits));
  const unused = without ? [...h.componentImports(ctx.ast).keys()].filter((local) => h.referenceCount(ctx.ast, local) > 0 && h.referenceCount(without, local) === 0) : [];
  return needed.length || unused.length ? h.importChanges(ctx.ast, ctx.text, ctx.eol, ctx.file, needed, unused, ctx.folders) : [];
}

/** The props that place a floating layer: a paste at a point writes its own. */
const POSITION_PROPS = new Set(["position", "constraintX", "constraintY", "insetTop", "insetRight", "insetBottom", "insetLeft"]);

/** The <Component> whose one layer `element` is (outside a <ComponentSet>), with its place in `nodePath`; else null. */
function mainOfRoot(nodePath, element) {
  const at = nodePath.length - 2;
  const parent = nodePath[at];
  if (parent?.type !== "JSXElement" || jsxName(parent.openingElement.name) !== "Component") return null;
  const layers = parent.children.filter((child) => child.type === "JSXElement" || (child.type === "JSXText" ? child.value.trim() : child.type === "JSXExpressionContainer" && child.expression.type !== "JSXEmptyExpression"));
  if (layers.length !== 1 || layers[0] !== element) return null;
  const set = nodePath[at - 1];
  if (set?.type === "JSXElement" && jsxName(set.openingElement.name) === "ComponentSet") return null;
  return { element: parent, at };
}

/** Where an element's place in its frame is written: a <Component>'s on its one layer (the main's root), else its own. */
function placedOf(element) {
  if (jsxName(element.openingElement.name) !== "Component") return element;
  const layers = element.children.filter((child) => child.type === "JSXElement");
  return layers.length === 1 ? layers[0] : element;
}
/** Layers that float themselves; any other floats in a Box of its own (edit/autoLayoutPlan.ts floatingCode). */
const FLOATS = new Set(["Stack", "Grid", "Box", "Shape"]);

/** The px an attribute is written as (`insetLeft={40}`, `{-4}`, `"40"`), else null (a token step, a binding). */
export function pxOf(attribute) {
  const value = attribute?.value;
  if (value?.type === "StringLiteral") return /^-?\d+(\.\d+)?$/.test(value.value) ? Number(value.value) : null;
  const expression = value?.type === "JSXExpressionContainer" ? value.expression : null;
  if (expression?.type === "NumericLiteral") return expression.value;
  if (expression?.type === "UnaryExpression" && expression.operator === "-" && expression.argument.type === "NumericLiteral") return -expression.argument.value;
  return null;
}

/**
 * Pasted layers placed at `at` px in a frame without auto layout (Figma's Paste here; ⌘V with nothing selected at its
 * place): the corner of the box around them goes there and each keeps its offset from the others (its own insetLeft /
 * insetTop; none: 0). Their constraints and other insets go (pinned left / top, as a move writes them). A layer that
 * cannot float itself (not a Stack / Grid / Box / Shape) floats in a Box of its own. `raw`: the pasted elements' code.
 */
export function floatAt(raw, at) {
  const wrapped = `<>\n${raw}\n</>`;
  const fragment = parseExpression(wrapped, { plugins: ["jsx", "typescript"], sourceType: "module" });
  const elements = fragment.children.filter((child) => child.type === "JSXElement");
  // A main component floats by its root (placedOf): the <Component> takes no place of its own.
  const own = elements.map((element) => {
    const placed = placedOf(element);
    const attributes = placed.openingElement.attributes.filter((attribute) => attribute.type === "JSXAttribute");
    const named = (name) => attributes.find((attribute) => jsxName(attribute.name) === name);
    return { element, placed, attributes, x: pxOf(named("insetLeft")) ?? 0, y: pxOf(named("insetTop")) ?? 0 };
  });
  const left = Math.min(...own.map((entry) => entry.x));
  const top = Math.min(...own.map((entry) => entry.y));
  const edits = [];
  for (const { element, placed, attributes, x, y } of own) {
    const place = `position="absolute" insetLeft={${Math.round(at.x + x - left)}} insetTop={${Math.round(at.y + y - top)}}`;
    const name = jsxName(placed.openingElement.name);
    if (FLOATS.has(name.slice(name.lastIndexOf(".") + 1))) {
      for (const attribute of attributes) {
        if (!POSITION_PROPS.has(jsxName(attribute.name))) continue;
        let start = attribute.start;
        while (start > 0 && /\s/.test(wrapped[start - 1])) start -= 1;
        edits.push({ start, end: attribute.end, text: "" });
      }
      edits.push({ start: placed.openingElement.name.end, end: placed.openingElement.name.end, text: ` ${place}` });
      continue;
    }
    const lineStart = wrapped.lastIndexOf("\n", element.start - 1) + 1;
    const indent = /^[ \t]*/.exec(wrapped.slice(lineStart))[0];
    const body = wrapped.slice(element.start, element.end).split("\n").map((line, index) => (index === 0 ? `${indent}  ${line}` : `  ${line}`)).join("\n");
    edits.push({ start: element.start, end: element.end, text: `<Box ${place}>\n${body}\n${indent}</Box>` });
  }
  return applyEdits(wrapped, edits).slice(3, -4);
}

/**
 * Pasted layers as layers on the canvas (Figma's, outside any frame; builder/looseLayer.ts): each element on its own,
 * without the props that placed it in its frame (position, constraints, insets), with its offset from the box around
 * them all where it floated (its insetLeft / insetTop; none: 0). A Box that only floated one layer gives that layer.
 * `raw`: the pasted elements' code. Returns [{ code, x, y }] in their order.
 */
export function looseLayers(raw) {
  const wrapped = `<>\n${raw}\n</>`;
  const fragment = parseExpression(wrapped, { plugins: ["jsx", "typescript"], sourceType: "module" });
  // A main component's place in its frame is its root's (placedOf): that root gives it up.
  const own = fragment.children.filter((child) => child.type === "JSXElement").map((element) => {
    const attributes = placedOf(element).openingElement.attributes.filter((attribute) => attribute.type === "JSXAttribute");
    const named = (name) => attributes.find((attribute) => jsxName(attribute.name) === name);
    return { element, attributes, x: pxOf(named("insetLeft")) ?? 0, y: pxOf(named("insetTop")) ?? 0 };
  });
  const left = Math.min(...own.map((entry) => entry.x));
  const top = Math.min(...own.map((entry) => entry.y));
  return own.map(({ element, attributes, x, y }) => {
    const kids = element.children.filter((child) => child.type === "JSXElement" || (child.type === "JSXText" ? child.value.trim() : child.type !== "JSXExpressionContainer" || child.expression.type !== "JSXEmptyExpression"));
    const wrapper = jsxName(element.openingElement.name) === "Box" && kids.length === 1 && kids[0].type === "JSXElement" && attributes.every((attribute) => POSITION_PROPS.has(jsxName(attribute.name)));
    const target = wrapper ? kids[0] : element;
    const edits = [];
    if (!wrapper) {
      for (const attribute of attributes) {
        if (!POSITION_PROPS.has(jsxName(attribute.name))) continue;
        let start = attribute.start;
        while (start > 0 && /[ \t]/.test(wrapped[start - 1])) start -= 1;
        edits.push({ start: start - target.start, end: attribute.end - target.start, text: "" });
      }
    }
    const lineStart = wrapped.lastIndexOf("\n", target.start - 1) + 1;
    const indent = /^[ \t]*/.exec(wrapped.slice(lineStart))[0];
    const code = applyEdits(wrapped.slice(target.start, target.end), edits).split("\n").map((line, index) => (index && line.startsWith(indent) ? line.slice(indent.length) : line)).join("\n");
    return { code, x: Math.round(x - left), y: Math.round(y - top) };
  });
}

/** Names pasted code may read without a binding where it lands. */
const GLOBALS = new Set(["undefined", "NaN", "Infinity", "Math", "Date", "Number", "String", "Boolean", "Array", "Object", "JSON", "Intl", "URL", "console", "window", "document"]);

/**
 * The plan for op pasteCode { code, before?, after?, replace?, state? } on the element the code goes into (⌘V / ⇧⌘R
 * from another file, after a cut, or an Assets item). `code` is one JSX element; every name it reads must exist where it
 * lands, or be a Zen component (imported as an insert does), `toast` (the component gains useToast()) or a name of
 * `state` (the component gains its useState lines, slots.mjs stateFor).
 */
export function pasteCodePlan(ctx, nodePath, op, h) {
  const { element: parent } = ctx;
  const parentName = jsxName(parent.openingElement.name);
  const raw = op.code;
  if (typeof raw !== "string" || !raw.trim()) h.refuse("pasteCode needs `code`: one JSX element");
  if (raw.length > 65536) h.refuse("The code is too long (64 KB at most)");
  if (/[\u2028\u2029]/.test(raw)) h.refuse("The code holds a line separator (U+2028/U+2029)");
  if (op.at !== undefined && !(op.at && Number.isFinite(op.at.x) && Number.isFinite(op.at.y))) h.refuse("`at` must be { x, y } in px");
  let code = raw.replace(/\r\n|\r/g, "\n").replace(/^(?:[ \t]*\n)+/, "").replace(/\s+$/, "");
  if (op.at) {
    try {
      code = floatAt(code, op.at);
    } catch (error) {
      h.refuse(`The clipboard is not JSX elements: ${error.message.replace(/\s*\(\d+:\d+\)$/, "")}`);
    }
  }
  // An Assets item with state (op.state, as insertChild takes it): its names are renamed fresh before anything reads them.
  const state = h.stateFor(ctx, code, op.state);
  const src = state.src;
  // One JSX element, or several side by side (several layers copied together), each one its own line(s).
  const wrapped = `<>\n${src}\n</>`;
  let fragment;
  try {
    fragment = parseExpression(wrapped, { plugins: ["jsx", "typescript"], sourceType: "module" });
  } catch (error) {
    h.refuse(`The clipboard is not JSX elements: ${error.message.replace(/\s*\(\d+:\d+\)$/, "")}`);
  }
  if (fragment.type !== "JSXFragment") h.refuse("The clipboard is not JSX elements");
  const elements = fragment.children.filter((child) => !(child.type === "JSXText" && !child.value.trim()));
  if (!elements.length || elements.some((child) => child.type !== "JSXElement")) h.refuse("The clipboard must hold JSX elements and nothing else");
  if (elements.length > 50) h.refuse("Paste 50 layers at most at once");
  let annotated = false;
  visit(fragment, null, null, (inner) => { if (inner.type === "JSXAttribute" && jsxName(inner.name) === "data-zen-src") annotated = true; });
  if (annotated) h.refuse("The code carries data-zen-src; the Studio adds it");
  const node = elements[0];
  const name = jsxName(node.openingElement.name);
  // Into an instance's slot (F7c): the instance's `slots` is written again, with the new layers at their place.
  const slot = op.slot !== undefined ? slotTarget(ctx, h, parent, op, elements.map((element) => jsxName(element.openingElement.name)), nodePath) : null;
  if (!slot) for (const element of elements) landing(h, jsxName(element.openingElement.name), parent, parentName, ctx, nodePath);
  const { entries, at, replaced } = slot ? { entries: [], at: 0, replaced: null } : positionIn(ctx, h, parent, parentName, op);
  const needed = [];
  const runtime = [];
  let toast = false;
  let media = false;
  const builderPage = h.LOCAL_PAGE.test(ctx.file ?? "");
  const declaring = h.varsDeclaration(ctx, op.vars);
  const names = new Set(elements.flatMap((element) => [...freeNames(element, h.patternNames, h.FUNCTION_TYPES)]));
  for (const used of names) {
    if (state.names.has(used) || h.bindingOf(nodePath, used)) continue;
    if (used === "vars" && op.vars) continue;
    // A builder page's own runtime (an instance <Use>, a main <Component>, proto.*): the builder import gains it.
    if (builderPage && h.BUILDER_RUNTIME.includes(used)) { runtime.push(used); continue; }
    if (used === "toast") { toast = true; continue; }
    if (used === "platformMedia") { media = true; continue; }
    if (/^[A-Z]/.test(used) && ctx.folders.has(used)) { needed.push(used); continue; }
    if (GLOBALS.has(used)) continue;
    h.refuse(/^[A-Z]/.test(used)
      ? `<${used}> is not a Zen component this file can import; paste it in the code`
      : `The pasted layer uses \`${used}\`, which does not exist inside <${parentName}>; paste it in the code`);
  }
  const pasted = { part: piece(wrapped, fragment, elements[0].start, elements.at(-1).end), name };
  const { edit, placed, within } = slot ? slotPlaced(ctx, h, slot, op, { ...pasted, count: elements.length, element: elements.length === 1 }) : place(ctx, h, parent, entries, at, pasted, name);
  const edits = [...placed.edits];
  if (replaced) edits.push(...replacing(ctx, h, replaced));
  const hooks = h.hookEdits(ctx, nodePath, { toast, statements: state.statements, react: state.react });
  edits.push(...hooks.edits);
  if (hooks.useToast) needed.push("useToast");
  if (media) edits.push(...h.mediaImportEdits(ctx));
  edits.push(...tidyImports(ctx, h, edits, needed));
  if (runtime.length) edits.push(...h.builderImportEdits(ctx.ast, ctx.text, ctx.eol, runtime));
  edits.push(...declaring);
  return {
    edits,
    focus: { edit, within, name },
    answer: "inserted",
    snippet: () => ({ reason: `a paste is not copied into the example snippet; update it by hand (<${name}>)` }),
  };
}

/**
 * The plan for op replaceElement { code, state? } on the element it replaces (Figma's Swap instance, Studio builder GĐ4
 * M2): `code`, one JSX element (a palette item's code), takes its place wherever it is written: a child, a prop's value
 * (`leading={<Avatar />}`), a .map row or what a function returns. The element's `key` goes onto the new one. Names the
 * code reads follow pasteCode (Zen components imported, `toast`, `state`); the components the swap leaves unused go.
 * One edit, one undo step. Answer: inserted: { loc } (the new element).
 */
export function replacePlan(ctx, nodePath, op, h) {
  const { element, text } = ctx;
  const raw = op.code;
  if (typeof raw !== "string" || !raw.trim()) h.refuse("replaceElement needs `code`: one JSX element");
  if (raw.length > 65536) h.refuse("The code is too long (64 KB at most)");
  if (/[\u2028\u2029]/.test(raw)) h.refuse("The code holds a line separator (U+2028/U+2029)");
  const state = h.stateFor(ctx, raw.replace(/\r\n|\r/g, "\n").trim(), op.state);
  let node;
  try {
    node = parseExpression(state.src, { plugins: ["jsx", "typescript"], sourceType: "module" });
  } catch (error) {
    h.refuse(`The code is not one JSX element: ${error.message.replace(/\s*\(\d+:\d+\)$/, "")}`);
  }
  if (node.type !== "JSXElement") h.refuse("The code must be one JSX element");
  const name = jsxName(node.openingElement.name);
  if (node.openingElement.attributes.some((attr) => attr.type === "JSXAttribute" && jsxName(attr.name) === "data-zen-src")) h.refuse("The code carries data-zen-src; the Studio adds it");
  // A parent that clones its only child (a Tooltip's trigger) takes the components cloning.json lists only.
  const holder = nodePath.at(-2);
  if (holder?.type === "JSXElement") {
    const into = cloning.parents[lastSegment(jsxName(holder.openingElement.name))];
    if (into && Array.isArray(into.only) && !into.only.includes(lastSegment(name))) h.refuse(`<${jsxName(holder.openingElement.name)}> holds ${into.only.map((only) => `<${only}>`).join(", ")} only.`);
  }
  const needed = [];
  let toast = false;
  let media = false;
  const runtime = [];
  const builderPage = h.LOCAL_PAGE.test(ctx.file ?? "");
  // The prototype variables the new code reads that the page lacks (Update from Figma, W-52 B4): declared with it.
  const declaring = h.varsDeclaration(ctx, op.vars);
  for (const used of freeNames(node, h.patternNames, h.FUNCTION_TYPES)) {
    if (state.names.has(used) || h.bindingOf(nodePath, used)) continue;
    if (used === "vars" && op.vars) continue;
    if (used === "toast") { toast = true; continue; }
    if (used === "platformMedia") { media = true; continue; }
    // A builder page's own runtime (an instance <Use>, a main <Component>, proto.*): the builder import gains it.
    if (builderPage && h.BUILDER_RUNTIME.includes(used)) { runtime.push(used); continue; }
    if (/^[A-Z]/.test(used) && ctx.folders.has(used)) { needed.push(used); continue; }
    if (GLOBALS.has(used)) continue;
    h.refuse(/^[A-Z]/.test(used) ? `<${used}> is not a Zen component this file can import` : `The new layer uses \`${used}\`, which does not exist here`);
  }
  // The element's key stays (a .map row keeps its identity), right after the new tag's name.
  const key = element.openingElement.attributes.find((attr) => attr.type === "JSXAttribute" && jsxName(attr.name) === "key");
  const hasKey = node.openingElement.attributes.some((attr) => attr.type === "JSXAttribute" && jsxName(attr.name) === "key");
  let src = state.src;
  if (key && !hasKey) {
    const at = node.openingElement.name.end - node.start;
    src = `${src.slice(0, at)} ${text.slice(key.start, key.end)}${src.slice(at)}`;
  }
  // Its later lines take the replaced element's indentation.
  const indent = indentAt(text, element.start);
  const body = src.split("\n").map((line, index) => (index === 0 || !line ? line : `${indent}${line}`)).join(ctx.eol);
  const edit = { start: element.start, end: element.end, text: body };
  const edits = [edit];
  const hooks = h.hookEdits(ctx, nodePath, { toast, statements: state.statements, react: state.react });
  edits.push(...hooks.edits);
  if (hooks.useToast) needed.push("useToast");
  if (media) edits.push(...h.mediaImportEdits(ctx));
  edits.push(...tidyImports(ctx, h, edits, needed));
  if (runtime.length) edits.push(...h.builderImportEdits(ctx.ast, ctx.text, ctx.eol, runtime));
  edits.push(...declaring);
  return {
    edits,
    focus: { edit, within: 0, name },
    answer: "inserted",
    snippet: () => ({ reason: `a swap is not copied into the example snippet; update it by hand (<${name}>)` }),
  };
}

/* ── several layers at once ──────────────────────────────────────────────────────────────────────────────────────── */

/**
 * The plan for op many { action, locs, ops?, opsByLoc? } (a multi-selection, Figma: Delete / ⌘D / a property on several
 * layers): every element at `locs` (one file) is removed, duplicated (each copy right after it) or given the same `ops`
 * (setProp / removeProp) in one edit, one undo step; `move` with `to` ("prev" / "next") steps them among their siblings
 * (manyMovePlan); `moveTo` with `parent`, `before`/`after` and `copy` drops them all into one place, together in
 * source order (manyMoveToPlan: a multi-layer drag). `opsByLoc` gives an element its own ops instead (Reset all
 * overrides on an instance and its nested instances, GĐ4 M3). An element inside another listed one goes with it. The
 * answer: removed: true, inserted: { loc, locs } (the first copy; each original's loc → its copy's), moved: { loc, locs }
 * (old loc → new loc) or updated: true.
 */
export function manyPlan(ctx, nodePath, op, h) {
  const { ast, text } = ctx;
  const action = op.action;
  if (!["remove", "duplicate", "setProps", "move", "moveTo", "components"].includes(action)) h.refuse('many needs `action`: "remove", "duplicate", "setProps", "move", "moveTo" or "components"');
  if (!Array.isArray(op.locs) || !op.locs.length || op.locs.length > 200 || op.locs.some((loc) => typeof loc !== "string" || !parseLoc(loc))) h.refuse("many needs `locs`: the \"<line>:<column>\" of each layer (200 at most)");
  const elements = [...new Set(op.locs)].map((loc) => {
    const element = findElement(ast, parseLoc(loc));
    if (!element) h.refuse(`No element starts at ${loc}; select the layers again`, "stale");
    return element;
  });
  // A layer inside another selected one goes (or is copied) with it.
  const outer = elements.filter((element) => !elements.some((other) => other !== element && other.start <= element.start && element.end <= other.end));
  outer.sort((a, b) => a.start - b.start);
  if (action === "setProps") {
    // setText too: Find and replace's Replace all (F10) rewrites the words of several layers in one edit, and Push changes
    // to main component writes an instance's text overrides into its main (F7b).
    const propOps = (ops) => Array.isArray(ops) && ops.length > 0 && ops.every((inner) => inner?.op === "setProp" || inner?.op === "removeProp" || inner?.op === "setText");
    const byLoc = op.opsByLoc && typeof op.opsByLoc === "object" ? op.opsByLoc : null;
    if (byLoc ? !op.locs.every((loc) => propOps(byLoc[loc])) : !propOps(op.ops)) h.refuse("setProps takes `ops` (or `opsByLoc`, one list per loc): setProp / removeProp / setText only");
    // Bottom-up, so the places above stay where they are; each element is found by its loc in the original text.
    let next = text;
    for (const element of [...elements].sort((a, b) => b.start - a.start)) {
      const loc = `${element.openingElement.loc.start.line}:${element.openingElement.loc.start.column}`;
      const own = byLoc ? byLoc[op.locs.find((candidate) => findElement(ast, parseLoc(candidate)) === element)] : op.ops;
      const result = applyOps(next, loc, jsxName(element.openingElement.name), own, { snippets: false, file: ctx.file });
      if (result.error) h.refuse(`<${jsxName(element.openingElement.name)}> at ${loc}: ${result.error}`);
      next = result.code;
    }
    return { edits: [{ start: 0, end: text.length, text: next }], focus: null, answer: "updated", snippet: () => ({ reason: "a change on several layers is not copied into the example snippet; update it by hand" }) };
  }
  if (action === "components") return manyComponentsPlan(ctx, elements, op, h);
  if (action === "move") return manyMovePlan(ctx, outer, op.to, h);
  if (action === "moveTo") return manyMoveToPlan(ctx, outer, op, h);
  const plans = outer.map((element) => {
    const path = pathTo(ast.program, element);
    if (!path) h.refuse("A layer is not in the file's tree", "not-found");
    const local = { ...ctx, element };
    h.guard(local, path, action === "remove" ? "removeElement" : "duplicateElement");
    if (action === "remove") return { edits: h.removal(local, path, path.length - 1, `<${jsxName(element.openingElement.name)}>`).edits, focus: null };
    // A drag's copies (⌥): each one's insets where it was let go (`placeByLoc`, keyed as `locs`).
    const own = op.placeByLoc && typeof op.placeByLoc === "object" ? op.placeByLoc[op.locs.find((candidate) => findElement(ast, parseLoc(candidate)) === element)] ?? null : null;
    return h.duplicatePlan(local, path, own ? null : op.offset ?? null, own);
  });
  const edits = plans.flatMap((plan) => plan.edits);
  const sorted = [...edits].sort((a, b) => a.start - b.start);
  for (let k = 1; k < sorted.length; k += 1) {
    if (sorted[k].start < sorted[k - 1].end) h.refuse("Two of the layers share code (one is inside a condition or a list of the other); change them one at a time");
  }
  if (action === "remove") return { edits, focus: null, answer: "removed", snippet: () => ({ reason: "removing several layers is not copied into the example snippet; update it by hand" }) };
  // Each copy's loc by its original's (2026-10-08: the client selects every copy, as Figma does after ⌘D).
  const focuses = plans.map((plan, k) => ({ ...plan.focus, from: locOfElement(outer[k]) }));
  return { edits, focus: focuses[0], focuses, answer: "inserted", snippet: () => ({ reason: "duplicating several layers is not copied into the example snippet; update it by hand" }) };
}

/** "<line>:<column>" of an element's opening tag. */
const locOfElement = (element) => `${element.openingElement.loc.start.line}:${element.openingElement.loc.start.column}`;

/**
 * Figma's Create multiple components (a page you made; plan F3): each element at `locs` becomes a main component where
 * it is, `<Component id name>` around it (`names[loc]` = { id, name }), in one edit. The import comes first, then the
 * wraps bottom-up, so each element's place is known when it is wrapped. Answer: updated.
 */
function manyComponentsPlan(ctx, elements, op, h) {
  const { ast, text, eol } = ctx;
  if (!h.LOCAL_PAGE.test(ctx.file ?? "")) h.refuse("Components are made on a page you made");
  const names = op.names && typeof op.names === "object" ? op.names : null;
  const named = elements.map((element) => {
    const entry = names?.[op.locs.find((loc) => findElement(ast, parseLoc(loc)) === element)];
    if (typeof entry?.id !== "string" || typeof entry?.name !== "string") h.refuse("components needs `names`: each layer's { id, name } by its loc");
    return { element, entry };
  });
  if (named.some(({ element }) => named.some((other) => other.element !== element && other.element.start <= element.start && element.end <= other.element.end))) h.refuse("One of the layers is inside another: make them components one at a time");
  const imported = applyEdits(text, h.builderImportEdits(ast, text, eol, ["Component"]));
  const shift = countLines(imported) - countLines(text);
  let next = imported;
  for (const { element, entry } of [...named].sort((a, b) => b.element.start - a.element.start)) {
    const loc = `${element.openingElement.loc.start.line + shift}:${element.openingElement.loc.start.column}`;
    const props = { id: { kind: "string", value: entry.id }, name: { kind: "string", value: entry.name } };
    const result = applyOps(next, loc, jsxName(element.openingElement.name), [{ op: "wrap", tag: "Component", props }], { snippets: false, file: ctx.file });
    if (result.error) h.refuse(`<${jsxName(element.openingElement.name)}> at ${loc}: ${result.error}`);
    next = result.code;
  }
  return { edits: [{ start: 0, end: text.length, text: next }], focus: null, answer: "updated", snippet: () => ({ reason: "making several components is not copied into the example snippet; update it by hand" }) };
}

/**
 * op many moveTo { parent, before?, after?, copy?, atByLoc?, looseByLoc? } (a drag of several layers, Figma: they land
 * together; `atByLoc` / `looseByLoc`: each layer's own `at` / `loose`, as one moveTo takes them): the same rules
 * as one moveTo for each layer (children only, not into itself, cloned parents, text parents, keys on a copy, every name
 * it reads the same where it lands), then one edit that removes them (a move) and puts them, in source order, one after
 * the other at the place. The answer (slots.mjs from `focuses`): moved / inserted { loc, locs: old loc → new loc }.
 */
function manyMoveToPlan(ctx, outer, op, h) {
  const { text, ast, eol } = ctx;
  const copy = op.copy === true;
  if (op.copy !== undefined && typeof op.copy !== "boolean") h.refuse("`copy` must be true or false");
  if (op.replace !== undefined && op.replace !== null) h.refuse("Several layers do not replace one; drop them beside it");
  if (op.slot !== undefined) h.refuse("Drop one layer at a time into an instance's slot");
  const { parent, parentName, parentPath } = destination(ctx, h, op.parent);
  const { entries, at } = positionIn(ctx, h, parent, parentName, op);
  const layers = outer.map((element) => {
    const nodePath = pathTo(ast.program, element);
    if (!nodePath) h.refuse("A layer is not in the file's tree", "not-found");
    const name = jsxName(element.openingElement.name);
    const what = `<${name}>`;
    const local = { ...ctx, element };
    h.guard(local, nodePath, "moveElement");
    let i = nodePath.length - 1;
    while (i > 0 && h.TS_WRAPPERS.has(nodePath[i - 1].type)) i -= 1;
    let unit = nodePath[i];
    let holderAt = i - 1;
    if (nodePath[holderAt]?.type === "JSXExpressionContainer" && (nodePath[i - 2]?.type === "JSXElement" || nodePath[i - 2]?.type === "JSXFragment")) {
      unit = nodePath[holderAt];
      holderAt -= 1;
    }
    const holder = nodePath[holderAt];
    if (holder?.type !== "JSXElement" && holder?.type !== "JSXFragment") h.refuse(`${what} sits in ${holder?.type === "JSXAttribute" ? "a prop" : h.WHERE[holder?.type] ?? "code the Studio does not restructure"}; only an element's children can be ${copy ? "copied" : "moved"} together. Edit it in the code.`);
    if (element.start <= parent.start && parent.end <= element.end) h.refuse(`${what} cannot go inside itself.`);
    clonedPlace(h, element, nodePath, holderAt, parent, copy);
    landing(h, name, parent, parentName, ctx, parentPath);
    if (copy && element.openingElement.attributes.some((attr) => attr.type === "JSXAttribute" && jsxName(attr.name) === "key")) h.refuse(`${what} has a key; a copy would repeat it. Edit it in the code.`);
    for (const used of freeNames(element, h.patternNames, h.FUNCTION_TYPES)) {
      const here = h.bindingOf(nodePath, used);
      const there = h.bindingOf(parentPath, used);
      if (!sameBinding(here, there)) h.refuse(`${what} uses \`${used}\` (${here?.what ?? "a global"}), which ${there ? "is something else" : "does not exist"} inside <${parentName}>; ${copy ? "copy" : "move"} it in the code.`);
    }
    const marker = h.detachMarker(holder, unit);
    const start = marker && /^\s*$/.test(text.slice(marker.end, unit.start)) ? marker.start : element.start;
    return { element, nodePath, name, unit, part: piece(text, element, start, element.end), lead: countLines(text.slice(start, element.start)) };
  });
  // The place names a child that stays (a moving one has no place left to be beside).
  const own = layers.map((layer) => entries.findIndex((entry) => entry.node === layer.unit || entry.node === layer.element));
  const named = op.before ?? op.after;
  if (named && !copy && layers.some((layer) => { const inner = findElement(ast, parseLoc(named)); return inner && layer.element.start <= inner.start && inner.end <= layer.element.end; })) h.refuse("Drop them beside a layer that is not moving.");
  if (!copy && own.every((k) => k >= 0)) {
    const sorted = [...own].sort((a, b) => a - b);
    if (sorted.every((k, n) => k === sorted[0] + n) && at >= sorted[0] && at <= sorted.at(-1) + 1) h.refuse("The layers are already there.");
  }
  // Each its own place: floated at its px in a frame without auto layout, or a layer on the canvas (a <Layer> each).
  const byLoc = (field) => (op[field] && typeof op[field] === "object" ? op[field] : null);
  const atByLoc = byLoc("atByLoc");
  const looseByLoc = byLoc("looseByLoc");
  if (atByLoc || looseByLoc) {
    for (const layer of layers) {
      const loc = locOfElement(layer.element);
      const one = looseByLoc ? { loose: looseByLoc[loc] } : { at: atByLoc[loc] };
      if ((looseByLoc && !looseByLoc[loc]) || (atByLoc && !atByLoc[loc])) h.refuse(`${looseByLoc ? "looseByLoc" : "atByLoc"} names no place for the layer at ${loc}`);
      layer.part = reshaped(text, layer.element, one, parentName, false, h);
      layer.lead = 0;
      if (looseByLoc) layer.name = /<Layer\b[^>]*>\s*<([\w.]+)/.exec(layer.part.src)?.[1] ?? layer.name;
    }
  }
  // One block of code: each layer's text with its own indentation taken off, one after the other.
  let lines = 0;
  const protect = new Set();
  const starts = [];
  const blocks = layers.map((layer) => {
    const flat = h.reindent(layer.part, "", eol);
    for (const index of layer.part.protect) protect.add(lines + index);
    starts.push(lines + layer.lead);
    lines += countLines(flat) + 1;
    return flat;
  });
  const block = { src: blocks.join(eol), base: "", protect };
  const first = layers[0];
  const { edit, placed } = place(ctx, h, parent, entries, at, { part: block, name: first.name }, first.name);
  const removed = copy ? [] : layers.flatMap((layer) => h.removal({ ...ctx, element: layer.element }, layer.nodePath, layer.nodePath.length - 1, `<${layer.name}>`).edits);
  for (const gone of removed) {
    if (gone.start < edit.start && edit.start < gone.end) h.refuse("The layers cannot be dropped there (inside the code they leave).");
  }
  const sorted = [...removed].sort((a, b) => a.start - b.start);
  for (let k = 1; k < sorted.length; k += 1) {
    if (sorted[k].start < sorted[k - 1].end) h.refuse("Two of the layers share code (one is inside a condition or a list of the other); move them one at a time");
  }
  // On the canvas they need Layer; floated in a Box of their own, Box; out of the Boxes that placed them, Box may go.
  if (looseByLoc) placed.edits.push(...h.builderImportEdits(ctx.ast, ctx.text, ctx.eol, ["Layer"]));
  if (atByLoc || looseByLoc) removed.push(...tidyImports(ctx, h, [...removed, ...placed.edits], layers.some((layer) => /^<Box\b/.test(layer.part.src) && jsxName(layer.element.openingElement.name) !== "Box") ? ["Box"] : []));
  // Each layer's opening tag in the placed text: the start of its line within the block, past the indentation.
  const origin = placed.focus.within;
  const focuses = layers.map((layer, k) => {
    let offset = origin;
    for (let n = 0; n < starts[k]; n += 1) offset = edit.text.indexOf("\n", offset) + 1;
    while (edit.text[offset] === " " || edit.text[offset] === "\t") offset += 1;
    const within = edit.text.startsWith(`<${layer.name}`, offset) ? offset : edit.text.indexOf(`<${layer.name}`, offset);
    return { edit, within, name: layer.name, from: locOfElement(layer.element) };
  });
  return {
    edits: [...removed, ...placed.edits],
    focus: focuses[0],
    focuses,
    answer: copy ? "inserted" : "moved",
    snippet: () => ({ reason: `${copy ? "copying" : "moving"} several layers is not copied into the example snippet; update it by hand` }),
  };
}

const countLines = (value) => (value.match(/\r\n|\n|\r/g) ?? []).length;

/** `raw` (one element's code) without the props that float it: it joins its new parent's auto layout. */
function inFlow(raw) {
  const wrapped = `<>\n${raw}\n</>`;
  const fragment = parseExpression(wrapped, { plugins: ["jsx", "typescript"], sourceType: "module" });
  const element = fragment.children.find((child) => child.type === "JSXElement");
  const edits = [];
  for (const attribute of element.openingElement.attributes) {
    if (attribute.type !== "JSXAttribute" || !POSITION_PROPS.has(jsxName(attribute.name))) continue;
    let start = attribute.start;
    while (start > 0 && /\s/.test(wrapped[start - 1])) start -= 1;
    edits.push({ start, end: attribute.end, text: "" });
  }
  return applyEdits(wrapped, edits).slice(3, -4);
}

/**
 * The plan for op ungroup { kids? } on a Box, Stack or Grid (Figma's ⇧⌘G: Ungroup, Remove frame; plan F3): its layers
 * take its place in its parent, keeping theirs on the canvas. `kids[loc]`: each layer's { x, y } in the parent's px
 * when the parent has no auto layout (they float there, pinned left / top); without `kids` they join the parent's
 * auto layout (their own position props go). The frame's own props go with it. Answer: moved { loc, locs } (each
 * layer's loc before → after).
 */
export function ungroupPlan(ctx, nodePath, op, h) {
  const { text, eol, element } = ctx;
  const name = jsxName(element.openingElement.name);
  if (!["Box", "Stack", "Grid"].includes(name.slice(name.lastIndexOf(".") + 1))) h.refuse(`Ungroup takes a group or a frame (a Box, Stack or Grid), not <${name}>`);
  const parent = nodePath.at(-2);
  if (parent?.type !== "JSXElement" || !parent.children.includes(element)) h.refuse(`<${name}> sits in a prop, a condition or a list: its layers have no frame to go to`);
  const kids = element.children.filter((child) => child.type === "JSXElement");
  if (element.children.some((child) => child.type !== "JSXElement" && !(child.type === "JSXText" && !child.value.trim()))) h.refuse(`<${name}> holds text or code (a list, a condition): ungroup it in the code`);
  if (!kids.length) h.refuse(`<${name}> holds no layers: Delete removes it`);
  if (op.kids !== undefined && (typeof op.kids !== "object" || kids.some((kid) => { const at = op.kids?.[locOfElement(kid)]; return !at || !Number.isFinite(at.x) || !Number.isFinite(at.y); }))) h.refuse("ungroup `kids` needs every layer's { x, y } by its loc");
  const base = indentAt(text, element.start);
  const blocks = kids.map((kid) => {
    const flat = h.reindent(piece(text, kid), "", eol);
    const code = op.kids ? floatAt(flat, op.kids[locOfElement(kid)]) : inFlow(flat);
    return { kid, name: /^<([\w.]+)/.exec(code)[1], code: code.split("\n").map((line, index) => (!line.trim() ? "" : index === 0 ? line : `${base}${line}`)).join(eol) };
  });
  const edit = { start: element.start, end: element.end, text: blocks.map((block) => block.code).join(`${eol}${base}`) };
  const needed = blocks.some((block) => block.name === "Box") ? ["Box"] : [];
  let within = 0;
  const focuses = blocks.map((block) => {
    const focus = { edit, within, name: block.name, from: locOfElement(block.kid) };
    within += block.code.length + eol.length + base.length;
    return focus;
  });
  return {
    edits: [edit, ...tidyImports(ctx, h, [edit], needed)],
    focus: focuses[0],
    focuses,
    answer: "moved",
    snippet: () => ({ reason: "ungrouping is not copied into the example snippet; update it by hand" }),
  };
}

/** An EditValue ({ kind, value }) as a JSX attribute. */
function attributeOf(name, value) {
  if (value?.kind === "boolean") return value.value ? name : `${name}={false}`;
  if (value?.kind === "number" && Number.isFinite(value.value)) return `${name}={${value.value}}`;
  if (value?.kind === "string") return /["\\{}<>]/.test(value.value) ? `${name}={${JSON.stringify(value.value)}}` : `${name}="${value.value}"`;
  return null;
}

/**
 * The plan for op group { with?, tag?, props?, box, kids } on one of the layers (Figma's Frame selection and ⌘G on
 * layers floating in a frame without auto layout; plan F3, decision 3): the element and the `with` elements, children
 * of one JSX element, go into one `<Box position="absolute" …box>` (`props` written on it) where the frontmost of them
 * was, and keep their place on the canvas: each one's insets become `kids[loc]` (px in the new Box; pinned left / top,
 * as a move writes them). Their code and ids go along as written. `flow`: the layers sat in auto layout, the Box takes
 * their place in the flow (no position of its own), sized to them. Answer: inserted { loc } (the Box).
 */
export function groupPlan(ctx, nodePath, op, h) {
  const { ast, text, eol } = ctx;
  const tag = op.tag ?? "Box";
  // A boolean group (F9b) is a Shape holding its shapes; Flatten and Outline stroke (`childless`) put one vector in
  // the layers' place.
  const shape = tag === "Shape" && (op.childless || op.props?.type?.value === "boolean");
  if (tag !== "Box" && !shape) h.refuse("group puts the layers in a Box, a boolean group or one vector");
  const box = op.box;
  if (!box || !["x", "y", "width", "height"].every((key) => Number.isFinite(box[key]))) h.refuse("group needs `box`: { x, y, width, height } in px");
  if (!op.childless && (!op.kids || typeof op.kids !== "object")) h.refuse("group needs `kids`: each layer's { x, y } in the new Box, by its loc");
  const locs = [locOfElement(ctx.element), ...(Array.isArray(op.with) ? op.with : [])];
  const elements = [...new Set(locs)].map((loc) => {
    const element = typeof loc === "string" && parseLoc(loc) ? findElement(ast, parseLoc(loc)) : null;
    if (!element) h.refuse(`No element starts at ${loc}; select the layers again`, "stale");
    const kid = op.childless ? { x: 0, y: 0 } : op.kids[loc];
    if (!kid || !Number.isFinite(kid.x) || !Number.isFinite(kid.y)) h.refuse(`group has no place for the layer at ${loc}`);
    return { element, kid };
  }).sort((a, b) => a.element.start - b.element.start);
  const parentPath = nodePath.slice(0, -1);
  const parent = parentPath.at(-1);
  if (parent?.type !== "JSXElement") h.refuse("Only layers of a frame are grouped (this one sits in a prop, a condition or a list)");
  if (elements.some(({ element }) => !parent.children.includes(element))) h.refuse("The layers must sit side by side in one frame to be grouped");
  // The Box takes the frontmost layer's place (the last in the code); each layer's code goes in, its own indentation
  // taken off and its insets the ones it keeps its place by.
  const last = elements.at(-1).element;
  const base = indentAt(text, last.start);
  const blocks = elements.map(({ element, kid }) => floatAt(h.reindent(piece(text, element), "", eol), kid).split("\n").map((line) => (line.trim() ? `${base}${UNIT}${line}` : "")).join(eol));
  const extra = Object.entries(op.props ?? {}).map(([name, value]) => attributeOf(name, value)).filter(Boolean);
  // In auto layout (`flow`) the Box takes the layers' place in the flow, sized to them; else it floats at `box`.
  const placed = op.flow ? [] : [`position="absolute"`, `insetLeft={${Math.round(box.x)}}`, `insetTop={${Math.round(box.y)}}`];
  const attrs = [...placed, `width={${Math.round(box.width)}}`, `height={${Math.round(box.height)}}`, ...extra].join(" ");
  let boxText = op.childless ? `<${tag} ${attrs} />` : `<${tag} ${attrs}>${eol}${blocks.join(eol)}${eol}${base}</${tag}>`;
  // Create component on several layers (a page you made): the Box is the main component's one layer.
  const component = op.component;
  if (component !== undefined && !(h.LOCAL_PAGE.test(ctx.file ?? "") && typeof component?.id === "string" && typeof component?.name === "string")) h.refuse("group `component` needs { id, name }, on a page you made");
  let within = 0;
  if (component) {
    const open = `<Component ${attributeOf("id", { kind: "string", value: component.id })} ${attributeOf("name", { kind: "string", value: component.name })}>`;
    boxText = `${open}${eol}${base}${UNIT}${boxText.split(eol).map((line, index) => (index === 0 || !line.trim() ? line : `${UNIT}${line}`)).join(eol)}${eol}${base}</Component>`;
    within = open.length + eol.length + base.length + UNIT.length;
  }
  const edit = { start: last.start, end: last.end, text: boxText };
  const removed = elements.slice(0, -1).flatMap(({ element }) => {
    const path = pathTo(ast.program, element);
    return h.removal({ ...ctx, element }, path, path.length - 1, `<${jsxName(element.openingElement.name)}>`).edits;
  });
  for (const gone of removed) {
    if (gone.end > edit.start) h.refuse("The layers cannot be grouped there");
  }
  const edits = [...removed, edit];
  edits.push(...tidyImports(ctx, h, edits, [tag]));
  if (component) edits.push(...h.builderImportEdits(ctx.ast, ctx.text, eol, ["Component"]));
  return {
    edits,
    focus: { edit, within, name: tag },
    answer: "inserted",
    snippet: () => ({ reason: "grouping layers is not copied into the example snippet; update it by hand" }),
  };
}

/**
 * Arrow keys on several layers of one parent (Figma's reorder in auto layout): each selected child takes one place
 * earlier (`prev`) or later (`next`), stepping over the unselected sibling next to it; a run of selected children moves
 * as a block, and one already at the edge stays (only when none can move it is refused). Each child's place is rewritten
 * with the child that lands there (a detach marker above a child moves with it). The answer: moved { loc, locs }, `locs`
 * mapping each moved layer's loc before the move to its loc after (a layer inside another selected one is not listed).
 */
function manyMovePlan(ctx, outer, to, h) {
  const { ast, text, eol } = ctx;
  if (to !== "prev" && to !== "next") h.refuse('move needs `to`: "prev" or "next"');
  let parent = null;
  const nodes = outer.map((element) => {
    const path = pathTo(ast.program, element);
    if (!path) h.refuse("A layer is not in the file's tree", "not-found");
    h.guard({ ...ctx, element }, path, "moveElement");
    let i = path.length - 1;
    if (path[i - 1]?.type === "JSXExpressionContainer") i -= 1;
    const holder = path[i - 1];
    const what = `<${jsxName(element.openingElement.name)}>`;
    if (holder?.type !== "JSXElement" && holder?.type !== "JSXFragment") h.refuse(`${what} is not one of an element's children (it sits in ${holder?.type === "JSXAttribute" ? "a prop" : h.WHERE[holder?.type] ?? "code"}); only children move.`);
    if (parent && holder !== parent) h.refuse("The layers sit in different parents; select layers of one parent to move them with the arrow keys");
    parent = holder;
    return path[i];
  });
  const siblings = parent.children.filter((child) => child.type !== "JSXText" && !h.isComment(child));
  const picked = new Set(nodes);
  const order = [...siblings];
  // Figma's step: walking toward the edge, a selected child swaps with the unselected one beside it.
  const step = to === "prev" ? 1 : -1;
  for (let k = to === "prev" ? 1 : order.length - 2; k >= 0 && k < order.length; k += step) {
    const other = k - step;
    if (picked.has(order[k]) && !picked.has(order[other])) [order[k], order[other]] = [order[other], order[k]];
  }
  if (order.every((child, k) => child === siblings[k])) {
    const holder = parent.type === "JSXFragment" ? "its fragment" : `<${jsxName(parent.openingElement.name)}>`;
    h.refuse(`The layers are already the ${to === "prev" ? "first" : "last"} items in ${holder}.`);
  }
  const unitOf = (child) => {
    const marker = h.detachMarker(parent, child);
    const start = marker && /^\s*$/.test(text.slice(marker.end, child.start)) ? marker.start : child.start;
    return { start, end: child.end, part: piece(text, child, start, child.end) };
  };
  const units = siblings.map(unitOf);
  // Every place that changes, and every selected child's place (its loc is read from its edit).
  const edits = [];
  const editOf = new Map();
  siblings.forEach((child, k) => {
    const landing = order[k];
    if (landing === child && !picked.has(landing)) return;
    const from = units[siblings.indexOf(landing)];
    const edit = { start: units[k].start, end: units[k].end, text: h.reindent(from.part, units[k].part.base, eol) };
    edits.push(edit);
    editOf.set(landing, { edit, base: units[k].part.base });
  });
  const focuses = outer.map((element, k) => {
    const node = nodes[k];
    const { edit, base } = editOf.get(node);
    const ownText = h.reindent(piece(text, element), base, eol);
    const from = `${element.openingElement.loc.start.line}:${element.openingElement.loc.start.column}`;
    return { edit, within: edit.text.length - ownText.length - (node.end - element.end), name: jsxName(element.openingElement.name), from };
  });
  return {
    edits,
    focus: focuses[0],
    focuses,
    answer: "moved",
    snippet: () => ({ reason: "moving several layers is not copied into the example snippet; update it by hand" }),
  };
}
