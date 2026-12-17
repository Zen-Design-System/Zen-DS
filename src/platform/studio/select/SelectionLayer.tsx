import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, useSyncExternalStore } from "react";
import { CropHandles, useCropActive } from "../draw/CropHandles";
import { ScaleHandles } from "../draw/ScaleHandles";
import { ArcHandles } from "./ArcHandles";
import { startVectorEdit, VectorHandles, vectorEditing } from "./VectorHandles";
import { RotateHandles } from "./RotateHandles";
import { layerIcon, layerName } from "./layerNames";
import { displayName } from "./layerMeta";
import { typographyStyles } from "../../../tokens/typography.generated";
import { canvasApi, getViewport } from "../canvas/viewport";
import { inspectorStatus } from "../inspector/status";
import { studioStore, useStudio } from "../store";
import type { StudioSelection } from "../types";
import { annotatedAt, childHits, findBySrc, frameOfFiber, hitForHost, isTypingTarget, layerHover, nestedHitAt, onSourceUpdate, parentHit, publishSelectionInfo, rectOf, selectHit, type FiberHit } from "./picker";
import { chainHas, deepLayerAt, isLayerPart, nestedPathOf, ownsText, parentLayerOf, deepPartAt, partForElement, pathOf, resolvePart, samePart, selectedPartStore, selectPart, withoutPart, type PartHit } from "./parts";
import { firstLayerPart } from "./layerParts";
import { clickTarget, layerInside, layersAt, sameElement } from "./clickTarget";
import { isLockedFrame, isLockedSrc } from "./layerMeta";
import { pageFile } from "../builder/store/pageStore";

/** The box around boxes (the multi-selection's union outline). */
function unionBox(boxes: Array<{ x: number; y: number; w: number; h: number }>) {
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return { x, y, w: Math.max(...boxes.map((box) => box.x + box.w)) - x, h: Math.max(...boxes.map((box) => box.y + box.h)) - y };
}

/** Whether the element under the pointer belongs to a locked layer (its own annotated layer is locked). */
const insideLocked = (element: Element | null | undefined) => Boolean(element && isLockedSrc(annotatedAt(element)?.src));

/** The layer itself, or the nearest one around it the canvas may pick (Figma skips locked layers); null when none is. */
function unlockedHit(hit: FiberHit | null, frame: Element | null): FiberHit | null {
  for (let at = hit, guard = 0; at && guard < 400; at = parentHit(at, frame), guard++) if (!isLockedSrc(at.src)) return at;
  return null;
}
import { tableDeep, tableDrill, tablePress, tableUp } from "../table/tableSelect";
import { dataGroupOfPart, dataItemOfPart, dataItemRootOf, groupPartAt, groupTitlePartOf, itemParts, rowPartAtPoint, sectionPartAtPoint } from "../slots/dataItems";
import { itemSelection } from "../slots/itemSelection";
import { openCanvasMenu, openEmptyCanvasMenu, openFrameMenu } from "../shell/CanvasMenu";
import { awaitedRender, awaitedRenderShown, awaitingWriteRender, remapPart, remapSelection, sameSelectedElement, writeRendered } from "./remap";
import { ResizeLayer } from "./ResizeLayer";
import { SpacingLayer } from "./SpacingLayer";
import { layerOfHit, multiSelection, selectLayers, toggleLayer, useExtraSelection, type ExtraLayer } from "./multiSelection";
import { isOffCanvasSelection } from "../slots/actions";
import { startTextEditOnPart, startTextEditOnSelection, tryStartTextEdit } from "../edit/textEdit";
import { pressDrags, pressLayer } from "../edit/drag";
import { pressDataItem } from "../edit/itemDrag";
import { startMarquee } from "../edit/marquee";
import { sameAreas, sameOwner, spacingAreas, type Box, type SpacingArea, type SpacingOwner } from "./spacing";
import { clipBox, clipInside, clipRectOf, type ClipCache } from "./clip";
import { MAIN_FRAME, variantKey } from "../mainComponent/model";
import { pickVariant } from "../mainComponent/select";
import { variantHover } from "../mainComponent/hover";
import { pressFrame } from "../builder/frameMove";
import { looseFrameOf } from "../builder/looseLayer";
import "./select.css";

/*
 * Select tool (spec §5): a transparent capture layer over the canvas viewport takes every pointer event, so the
 * examples never see hover, focus or clicks; document.elementsFromPoint finds what lies under the cursor. Outlines are
 * drawn here in viewport coordinates and follow pan/zoom, scrolling inside frames, resizes and re-renders.
 */

/** An outline with its name tag: `meta` is the file:line of an element, "in <Owner>" for a part. */
type Tagged = Box & { name: string; src: string; meta: string; component?: "main" | "instance" };
/** Figma's component colour: a main component's root layer or an instance (`<Use>`), from the marks renderPage gives them. */
const componentKind = (props: Record<string, unknown> | undefined) => (props?.["data-zen-main"] ? "main" as const : props?.["data-zen-instance"] ? "instance" as const : undefined);
/** `spacing`: the selection's padding and gap areas; `spacingOwner`: the element they belong to. */
type Overlay = { hover: Tagged | null; selected: Tagged | null; owner: Box | null; instances: Box[]; extras: Box[]; items: Box[]; spacing: SpacingArea[]; spacingOwner: SpacingOwner | null };
type Pick =
  /** `element`: the topmost DOM node under the pointer (deep select starts there). */
  | { kind: "node"; hit: FiberHit; frame: Element; element: Element }
  | { kind: "frame"; frame: Element }
  /** In the Main component frame: a variant or a layer of it (mainComponent/select.ts), not JSX of the page. */
  | { kind: "variant"; frame: Element; element: Element }
  | { kind: "chrome"; element: Element }
  | { kind: "empty" };

const emptyOverlay: Overlay = { hover: null, selected: null, owner: null, instances: [], extras: [], items: [], spacing: [], spacingOwner: null };

/** Layers whose text a double-click that lands on them edits at once (Figma's text layers). */
const TEXT_LAYER = /^(Text|Heading|Link|p|span|label|a|strong|em|small|h[1-6])$/;

type NodeSelection = Extract<StudioSelection, { kind: "node" }>;

/*
 * The selected element followed through re-renders by its first DOM node (React keeps host nodes when it re-renders
 * after a source edit), with the annotation the canvas showed and the selection's location when they last agreed.
 */
type Tracked = { host: WeakRef<Element>; name: string; domSrc: string; selSrc: string; selection: StudioSelection };
/* The selected part, followed through re-renders by its first DOM node (its path is recomputed from it). */
type TrackedPart = { element: WeakRef<Element>; name: string; selection: StudioSelection };

function selectionKey(selection: StudioSelection | null) {
  if (!selection) return "";
  if (selection.kind === "frame") return `frame:${selection.frameId}`;
  if (selection.kind === "variant") return `variant:${variantKey(selection)}`;
  return `node:${selection.src}#${selection.instance}${selection.part ? `/${selection.part.path.join(".")}:${selection.part.name}` : ""}`;
}

/*
 * The deepest DOM node at a point, below `element` (the topmost hit): icons and labels often take no pointer events
 * (pointer-events: none), so elementsFromPoint stops at their button. An icon's drawing (inside its svg) is not a part.
 */
function deepestAt(element: Element, x: number, y: number): Element {
  let current = element;
  try {
    for (let depth = 0; depth < 40 && current.localName !== "svg"; depth++) {
      let next: Element | null = null;
      for (let index = current.children.length - 1; index >= 0; index--) {
        const child = current.children[index];
        const rect = child.getBoundingClientRect();
        if (!rect.width || !rect.height || x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) continue;
        if (getComputedStyle(child).visibility === "hidden") continue;
        next = child;
        break;
      }
      if (!next) break;
      current = next;
    }
  } catch {
    // A node went away mid-walk: the deepest one found.
  }
  return current;
}

/** A Screen's dashed "Add Top / Bottom Navigation" on the canvas (runtime PartPlaceholder): frame chrome with no menu. */
const PLACEHOLDER = "[data-studio-placeholder]";
/** What a right-click needs of its event: React's on the capture layer, or the DOM's handed back from a placeholder. */
type MenuPress = { clientX: number; clientY: number; metaKey: boolean; ctrlKey: boolean; preventDefault: () => void };

function frameElement(world: Element | null, frameId: string | null) {
  if (!world || !frameId) return null;
  return Array.from(world.querySelectorAll("[data-studio-frame]")).find((frame) => frame.getAttribute("data-studio-frame") === frameId) ?? null;
}

const sameBox = (a: Box | null, b: Box | null) => a === b || Boolean(a && b && Math.abs(a.x - b.x) < 0.25 && Math.abs(a.y - b.y) < 0.25 && Math.abs(a.w - b.w) < 0.25 && Math.abs(a.h - b.h) < 0.25);
const sameList = (a: Box[], b: Box[]) => a.length === b.length && a.every((box, index) => sameBox(box, b[index]));
const sameTagged = (a: Tagged | null, b: Tagged | null) => a === b || Boolean(a && b && a.src === b.src && a.name === b.name && a.meta === b.meta && sameBox(a, b));
const sameOverlay = (a: Overlay, b: Overlay) => sameTagged(a.hover, b.hover) && sameTagged(a.selected, b.selected) && sameBox(a.owner, b.owner) && sameList(a.instances, b.instances) && sameList(a.extras, b.extras) && sameList(a.items, b.items) && sameAreas(a.spacing, b.spacing) && sameOwner(a.spacingOwner, b.spacingOwner);

/**
 * A part's name on its canvas tag, as the Layers panel lists it: a text by its words, a nested instance by its Figma
 * layer name (Metric, Icon); null for a DOM part (2026-10-27: "span in MetricCard" was a code word on the canvas).
 */
function partTagName(part: PartHit): string | null {
  if (!part.isComponent) {
    if (!ownsText(part.element)) return null;
    const words = (part.element.textContent ?? "").trim().replace(/\s+/g, " ");
    return words.length > 28 ? `${words.slice(0, 28)}…` : words;
  }
  return nestedPathOf(part)?.split("/").pop()?.replace(/\[[^\]]*\]$/, "") ?? null;
}

/** Capture layer (Select tool) + hover/selection outlines, in canvas-viewport coordinates. */
/** `part` as drawn now: the same part found again from its path when the canvas drew its element anew. */
function livePart(owner: FiberHit, part: PartHit): PartHit | null {
  if (part.element.isConnected) return part;
  return resolvePart(owner.hosts[0]?.isConnected ? owner : part.owner, { path: part.path, name: part.name });
}

/** The parts of the items selected with `part` (Shift/⌘+click, itemSelection.ts): none unless `part` is an item of that slot. */
function itemExtras(part: PartHit | null): PartHit[] {
  const set = itemSelection.get();
  const item = part && set ? dataItemRootOf(part) : null;
  if (!part || !set || !item || set.prop !== item.slot.prop) return [];
  return itemParts(part.owner, item.slot).filter((candidate, index): candidate is PartHit => Boolean(candidate) && set.indices.includes(index));
}

/** A double-click shows the layer's properties on the Design tab, but the Prototype tab stays (Figma's; walk 2026-10-29 W-37). */
function showDesignTab() {
  if (studioStore.getState().inspectorTab !== "prototype") studioStore.setState({ inspectorTab: "design" });
}

export function SelectionLayer({ viewport, world }: { viewport: HTMLElement | null; world: HTMLElement | null }) {
  const tool = useStudio((state) => state.tool);
  const presenting = useStudio((state) => state.presenting);
  const cropActive = useCropActive();
  const selection = useStudio((state) => state.selection);
  // Shift multi-selection (select/multiSelection.ts): the other selected layers, outlined as extras.
  const extraLayers = useExtraSelection();
  // A vector in vertex edit (VectorHandles.tsx): its resize handles step aside.
  const vectorEdit = useSyncExternalStore(vectorEditing.subscribe, vectorEditing.get, () => null);
  const rootRef = useRef<HTMLDivElement>(null);
  const captureRef = useRef<HTMLDivElement>(null);
  const [overlay, setOverlay] = useState<Overlay>(emptyOverlay);
  const overlayRef = useRef(overlay);
  const selectedRef = useRef<FiberHit | null>(null);
  /** The selected part of selectedRef (deep select), or null. */
  const partRef = useRef<PartHit | null>(null);
  const trackedPartRef = useRef<TrackedPart | null>(null);
  /**
   * The selection at a press on a layer, before the press changes it. A pointerdown's `detail` is 0 in Chromium, so the
   * second press of a double-click sets it too: a double-click reads the selection its first click made.
   */
  const pressSelectionRef = useRef<StudioSelection | null>(null);
  /** The selection at the latest press on the canvas, before the press changes it (any kind of press). */
  const pressStartRef = useRef<StudioSelection | null>(null);
  /**
   * The selection before the current click sequence's first press: copied from pressStartRef by the mousedown whose
   * click count (`detail`, which pointerdown lacks) is 1. A text layer edits on a double-click only if it was selected
   * before the double-click began (user 2026-12-15).
   */
  const sequenceStartRef = useRef<StudioSelection | null>(null);
  /** Cmd/Ctrl held: hover and click reach the parts inside components. */
  const deepRef = useRef(false);
  /** The stored part was not found yet (selection key, since when). */
  const partMissRef = useRef<{ key: string; at: number } | null>(null);
  /** The latest resolve(), for the part's grace-period retry. */
  const resolveRef = useRef<() => boolean>(() => true);
  const instancesRef = useRef<FiberHit[]>([]);
  const extrasRef = useRef<FiberHit[]>([]);
  const trackedRef = useRef<Tracked | null>(null);
  const hoverRef = useRef<FiberHit | null>(null);
  const hoverFrameRef = useRef<Element | null>(null);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const passThroughRef = useRef(false);
  const spaceRef = useRef(false);
  const frameRequest = useRef(0);
  const settleUntil = useRef(0);
  const toolRef = useRef(tool);
  toolRef.current = tool;

  const measure = useCallback(() => {
    frameRequest.current = 0;
    const root = rootRef.current;
    if (!root) return;
    const origin = root.getBoundingClientRect();
    const toBox = (rect: DOMRect): Box => ({ x: rect.left - origin.left, y: rect.top - origin.top, w: rect.width, h: rect.height });
    // Outlines and tints stop where a clipping ancestor (a scroll box, the frame) hides the layer (select/clip.ts).
    const clips: ClipCache = new Map();
    const boxOf = (hit: FiberHit | null) => {
      const rect = hit ? rectOf(hit.hosts) : null;
      return rect && hit ? clipBox(toBox(rect), clipRectOf(hit.hosts[0], clips), origin) : null;
    };
    const tagged = (hit: FiberHit | null): Tagged | null => {
      const box = boxOf(hit);
      if (!hit || !box) return null;
      const owner = (hit as Partial<PartHit>).owner;
      // A data-slot item reads as Figma names it (Menu-Item in Body-Content), not its internal component.
      const item = owner ? dataItemRootOf(hit as PartHit) : null;
      if (item) return { ...box, name: item.slot.itemName, src: hit.src, meta: `in ${item.slot.name}` };
      const group = owner ? dataGroupOfPart(hit as PartHit) : null;
      if (group) return { ...box, name: group.role === "title" ? "Section-Title" : group.role === "list" ? "Section rows" : "Section", src: hit.src, meta: `in ${group.slot.name}` };
      const partName = owner ? partTagName(hit as PartHit) : null;
      return { ...box, name: partName ?? (owner ? layerName(hit.name, hit.props) : displayName(hit.name, hit.props, hit.src)), src: hit.src, meta: owner ? `in ${owner.name}` : "", component: owner ? undefined : componentKind(hit.props) };
    };
    const part = partRef.current;
    const selected = part ?? selectedRef.current;
    const hover = layerHover.get() ?? (toolRef.current === "select" ? hoverRef.current : null);
    // Padding and gaps: a layout component's edit its props; a part's or a host element's are shown read-only.
    // Several layers selected: no spacing areas (they would edit the primary alone, and take the press a drag of all needs).
    const layout = selected && !extrasRef.current.length ? spacingAreas(selected, Boolean(part), toBox) : { owner: null, areas: [] };
    const inside = layout.areas.length ? clipInside(selected?.hosts[0], clips) : null;
    if (inside) layout.areas = layout.areas.flatMap((area) => clipBox(area, inside, origin) ?? []);
    const next: Overlay = {
      hover: hover && (!selected || hover.fiber !== selected.fiber) ? tagged(hover) : null,
      selected: tagged(selected),
      owner: part ? boxOf(selectedRef.current) : null,
      instances: toolRef.current === "select" && !part ? instancesRef.current.flatMap((hit) => boxOf(hit) ?? []) : [],
      extras: extrasRef.current.flatMap((hit) => boxOf(hit) ?? []),
      // Not "extra" layers (single-layer actions still work on the item and its slot): their own kind.
      items: itemExtras(part).flatMap((hit) => boxOf(hit) ?? []),
      spacing: layout.areas,
      spacingOwner: layout.owner,
    };
    if (!sameOverlay(next, overlayRef.current)) {
      overlayRef.current = next;
      setOverlay(next);
    }
    // Keep following for a moment after a change (CSS transitions, layout settling).
    if (performance.now() < settleUntil.current) frameRequest.current = requestAnimationFrame(measure);
  }, []);

  const schedule = useCallback((settle = 240) => {
    settleUntil.current = Math.max(settleUntil.current, performance.now() + settle);
    if (!frameRequest.current) frameRequest.current = requestAnimationFrame(measure);
  }, [measure]);

  /** The stored selection no longer matches what the canvas renders: drop it and say so, never move it silently. */
  const dropLost = useCallback(() => {
    // A selection the Studio's own write moved onto an element the next render shows (Detach) is never given up for the
    // render before it.
    if (awaitedRender(studioStore.getState().selection)) return;
    selectedRef.current = null;
    instancesRef.current = [];
    trackedRef.current = null;
    partRef.current = null;
    trackedPartRef.current = null;
    selectedPartStore.set(null);
    publishSelectionInfo("", 0);
    if (studioStore.getState().selection?.kind !== "node") return;
    inspectorStatus.set("negative", "Selection lost after the file changed");
    studioStore.setState({ selection: null });
  }, []);

  /**
   * The selected part of `owner`: followed by its first DOM node while that is still rendered (its path recomputed),
   * else found by its path. A part that is gone leaves the owner selected and says so.
   */
  const adoptPart = useCallback((owner: FiberHit, current: NodeSelection) => {
    const ref = current.part;
    if (!ref) {
      partRef.current = null;
      trackedPartRef.current = null;
      selectedPartStore.set(null);
      return;
    }
    const tracked = trackedPartRef.current && sameSelectedElement(trackedPartRef.current.selection, current) ? trackedPartRef.current : null;
    const element = tracked?.element.deref();
    let part = tracked && element?.isConnected ? partForElement(owner, element, tracked.name) : null;
    part ??= resolvePart(owner, ref);
    if (!part) {
      partRef.current = null;
      trackedPartRef.current = null;
      selectedPartStore.set(null);
      // Content that loads a moment later (lazy icons) gets a short grace period before the part is given up.
      const key = selectionKey(current);
      const miss = partMissRef.current;
      if (!miss || miss.key !== key) {
        partMissRef.current = { key, at: performance.now() };
        window.setTimeout(() => { if (partMissRef.current?.key === key) resolveRef.current(); }, 700);
        return;
      }
      if (performance.now() - miss.at < 600) return;
      partMissRef.current = null;
      inspectorStatus.set("neutral", `${ref.name} is not rendered any more: ${owner.name} is selected`);
      studioStore.setState({ selection: withoutPart(current) });
      return;
    }
    partMissRef.current = null;
    partRef.current = part;
    selectedPartStore.set(part);
    trackedPartRef.current = { element: new WeakRef(part.element), name: part.name, selection: current };
    if (part.path.join(".") !== ref.path.join(".")) {
      remapPart({ path: part.path, name: part.name });
      if (trackedPartRef.current) trackedPartRef.current.selection = studioStore.getState().selection ?? current;
    }
  }, []);

  /** Shows `hit` as the selection; `agreed` when the canvas and the stored location name the same place. */
  const adopt = useCallback((hit: FiberHit, current: NodeSelection, agreed: boolean) => {
    selectedRef.current = hit;
    // Other instances of the same JSX element, from the same render as the hit.
    const all = world ? findBySrc(world, hit.src) : [];
    instancesRef.current = all.filter((other) => other.fiber !== hit.fiber && other.hosts[0] !== hit.hosts[0]);
    publishSelectionInfo(current.src, Math.max(all.length, 1));
    const host = hit.hosts[0];
    const tracked = trackedRef.current;
    if (!agreed && tracked) tracked.selection = current;
    else trackedRef.current = host ? { host: new WeakRef(host), name: hit.name, domSrc: hit.src, selSrc: current.src, selection: current } : null;
    adoptPart(hit, current);
  }, [world, adoptPart]);

  /*
   * Resolve the stored selection (src + instance) to rendered DOM; retried while the page renders (reload, HMR).
   * 1. The element is followed by its first DOM node. While the canvas still shows the render before a write it stays
   *    put (the stored location may already be remapped for that write). After a re-render the node's new annotation is
   *    the truth when the Studio did not remap the selection (a change from another session or the editor).
   * 2. Else by source location, and a hit whose name differs from the selection is stale: the selection is dropped
   *    rather than silently moved to another element.
   */
  const resolve = useCallback(() => {
    const current = studioStore.getState().selection;
    if (!world || current?.kind !== "node") {
      selectedRef.current = null;
      instancesRef.current = [];
      trackedRef.current = null;
      partRef.current = null;
      trackedPartRef.current = null;
      selectedPartStore.set(null);
      publishSelectionInfo("", 0);
      return true;
    }
    const before = awaitedRender(current);
    if (before) {
      // Waiting for the element a Studio write creates (Detach, its undo): only an element of its name that was not on
      // the page before the write is it (React keeps the nodes of the rows a write did not change); until the
      // re-render shows it, nothing is adopted and nothing is dropped.
      const hit = findBySrc(world, current.src)[current.instance] ?? null;
      if (!hit || hit.name !== current.name || !hit.hosts.length || before.has(hit.hosts[0])) return false;
      trackedRef.current = null;
      adopt(hit, current, true);
      awaitedRenderShown(current);
      return true;
    }
    const tracked = trackedRef.current && sameSelectedElement(trackedRef.current.selection, current) ? trackedRef.current : null;
    const host = tracked?.host.deref();
    const followed = tracked && host?.isConnected ? hitForHost(host, tracked.name) : null;
    if (tracked && followed) {
      if (followed.src === current.src) {
        adopt(followed, current, true);
        return true;
      }
      if (followed.src === tracked.domSrc) {
        // Not re-rendered yet.
        adopt(followed, current, false);
        return true;
      }
      // The DOM moved and the selection did not follow yet. Not when a Studio write already remapped the selection since
      // it was tracked (`current` is then a newer object): until the re-render the node still carries the old line, and
      // following it would undo the write's remap (a nested edit above the owner, switched on then off).
      if (current.src === tracked.selSrc && current === tracked.selection) {
        remapSelection(followed.src);
        return true;
      }
      // Re-rendered somewhere other than where the Studio's own write put it: trust the write (React may have reused
      // the node for a sibling inserted before it).
    }
    const hits = findBySrc(world, current.src);
    const hit = hits[current.instance] ?? hits[0] ?? null;
    if (!hit) return false;
    if (hit.name !== current.name) {
      // The canvas may still show the render before a write: wait for the re-render before judging.
      if (awaitingWriteRender()) return false;
      dropLost();
      return true;
    }
    adopt(hit, current, true);
    return true;
  }, [world, adopt, dropLost]);
  resolveRef.current = () => {
    const found = resolve();
    schedule();
    return found;
  };

  const key = selectionKey(selection);
  useEffect(() => {
    let tries = 0;
    let timer = 0;
    let afterUpdate = false;
    const attempt = () => {
      const found = resolve();
      schedule();
      if (found) return;
      // An awaited element (Detach) keeps the retries going until it renders or its wait ends.
      if (tries++ < 20 || awaitedRender(studioStore.getState().selection)) timer = window.setTimeout(attempt, 100);
      // Still nowhere on the canvas after a source update: the file changed under it (another session, the editor) —
      // unless the inspector selected it from the source because the canvas cannot show it (an overlay's slot content).
      else if (afterUpdate && !isOffCanvasSelection(studioStore.getState().selection)) dropLost();
    };
    attempt();
    const offUpdate = onSourceUpdate(() => { writeRendered(); afterUpdate = true; tries = 0; window.clearTimeout(timer); attempt(); });
    return () => { window.clearTimeout(timer); offUpdate(); };
  }, [key, resolve, schedule, dropLost]);

  /** The extra layers on the canvas: each one's render (`instance`), dropped while the name there differs. */
  // The other items selected with the selected one (itemSelection.ts): outlined like extra layers.
  useEffect(() => itemSelection.subscribe(() => schedule(0)), [schedule]);

  const resolveExtras = useCallback((layers: ExtraLayer[]) => {
    extrasRef.current = world ? layers.flatMap((layer) => {
      const hit = findBySrc(world, layer.src)[layer.instance] ?? null;
      return hit && hit.name === layer.name && hit.hosts.length ? [hit] : [];
    }) : [];
    schedule(0);
  }, [world, schedule]);
  useEffect(() => {
    resolveExtras(extraLayers);
    // After a source update the canvas re-renders: read them again once it settled.
    let timer = 0;
    const off = onSourceUpdate(() => { window.clearTimeout(timer); timer = window.setTimeout(() => resolveExtras(multiSelection.get()), 150); });
    return () => { window.clearTimeout(timer); off(); };
  }, [extraLayers, resolveExtras]);

  // Re-measure on pan/zoom, scrolling inside frames, resizes and DOM changes (throttled).
  useEffect(() => {
    const offCanvas = canvasApi.onChange(() => schedule(0));
    const offHover = layerHover.subscribe(() => schedule(0));
    const onScroll = () => schedule(0);
    const onResize = () => schedule();
    world?.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onResize);
    let mutationTimer = 0;
    const mutations = new MutationObserver(() => {
      if (mutationTimer) return;
      mutationTimer = window.setTimeout(() => {
        mutationTimer = 0;
        // Re-walk the fibers only when the rendered element went away (re-render, HMR) or is not found yet.
        const connected = (hit: FiberHit) => hit.hosts.length > 0 && hit.hosts.every((host) => host.isConnected);
        const selected = selectedRef.current;
        const stale = !selected || !connected(selected) || instancesRef.current.some((hit) => !connected(hit)) || Boolean(partRef.current && !connected(partRef.current));
        if (stale && studioStore.getState().selection?.kind === "node") resolve();
        if (extrasRef.current.some((hit) => !connected(hit))) resolveExtras(multiSelection.get());
        else if (partRef.current) {
          // The part is still rendered, but nodes before it may have come or gone: keep its stored path current.
          const part = partRef.current;
          const path = pathOf(part.owner, part.element);
          if (path && path.join(".") !== part.path.join(".")) {
            partRef.current = { ...part, path };
            selectedPartStore.set(partRef.current);
            remapPart({ path, name: part.name });
            if (trackedPartRef.current) trackedPartRef.current.selection = studioStore.getState().selection ?? trackedPartRef.current.selection;
          }
        }
        if (hoverRef.current && !hoverRef.current.hosts.every((host) => host.isConnected)) hoverRef.current = null;
        schedule();
      }, 150);
    });
    if (world) mutations.observe(world, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "style", "hidden", "open", "data-state"] });
    const resizes = new ResizeObserver(() => schedule());
    if (viewport) resizes.observe(viewport);
    if (world) resizes.observe(world);
    return () => {
      offCanvas();
      offHover();
      world?.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onResize);
      window.clearTimeout(mutationTimer);
      mutations.disconnect();
      resizes.disconnect();
    };
  }, [viewport, world, resolve, resolveExtras, schedule]);

  // The selected element's own size changes (content edits, playground props).
  const selectedHosts = overlay.selected ? selectedRef.current?.hosts : undefined;
  useEffect(() => {
    if (!selectedHosts?.length) return undefined;
    const resizes = new ResizeObserver(() => schedule());
    selectedHosts.forEach((host) => resizes.observe(host));
    return () => resizes.disconnect();
  }, [selectedHosts, schedule]);

  const setHoverFrame = useCallback((frame: Element | null) => {
    if (hoverFrameRef.current === frame) return;
    hoverFrameRef.current?.removeAttribute("data-studio-hover");
    hoverFrameRef.current = frame;
    frame?.setAttribute("data-studio-hover", "true");
  }, []);

  const setPassThrough = useCallback((on: boolean) => {
    if (passThroughRef.current === on) return;
    passThroughRef.current = on;
    if (captureRef.current) captureRef.current.style.pointerEvents = on ? "none" : "";
  }, []);

  /** What is under the pointer; `through` names frame chrome the pick passes (a right-click's, below). */
  const pick = useCallback((x: number, y: number, through?: string): Pick => {
    if (!world) return { kind: "empty" };
    const root = rootRef.current;
    // Overlays an example left open take no pointer events in Select (studio.css): hit-test them for this pick only.
    const portal = world.closest(".studio-canvas-area")?.querySelector<HTMLElement>(":scope > .studio-portal-root") ?? null;
    if (portal) portal.dataset.picking = "true";
    let elements: Element[];
    try {
      elements = document.elementsFromPoint(x, y);
    } finally {
      if (portal) delete portal.dataset.picking;
    }
    for (const element of elements) {
      if (root?.contains(element)) continue;
      // An overlay of an example (a Dialog it opened): the element that renders it, in the frame it renders from.
      if (portal?.contains(element)) {
        const hit = annotatedAt(element);
        const frame = hit ? frameOfFiber(hit.fiber, world) : null;
        if (hit && frame && hit.hosts.length) return { kind: "node", hit, frame, element };
        continue;
      }
      // Studio chrome over the canvas (frame labels, zoom, status) or the empty canvas: nothing of the world here.
      if (!world.contains(element)) return { kind: "empty" };
      const chrome = element.closest("[data-studio-frame-chrome]");
      if (chrome && through && chrome.matches(through)) continue;
      if (chrome) return { kind: "chrome", element };
      const frame = element.closest("[data-studio-frame]");
      if (!frame) return { kind: "empty" };
      if (frame.getAttribute("data-studio-frame") === MAIN_FRAME) return { kind: "variant", frame, element };
      // Figma's lock (edit/lock.ts): a locked frame is not picked at all; a locked layer gives the press to the nearest
      // layer around it that is not locked.
      const local = studioStore.getState().localPage;
      if (local && isLockedFrame(pageFile(local), frame.getAttribute("data-studio-frame"))) return { kind: "empty" };
      const hit = annotatedAt(element);
      // A Screen's own background (no layer there) is its frame, as a click on a Figma frame's empty area selects the
      // frame (walk W-27: it selected "Screen · Local component" with a Typography panel).
      if (hit?.name === "Screen") return { kind: "frame", frame };
      if (hit && hit.hosts.length && frame.contains(hit.hosts[0])) {
        const open = isLockedSrc(hit.src) ? unlockedHit(hit, frame) : hit;
        if (open?.hosts.length) return { kind: "node", hit: open, frame, element: open === hit ? element : open.hosts[0] };
      }
      return { kind: "frame", frame };
    }
    return { kind: "empty" };
  }, [world]);

  /**
   * A press on the selected element where an outer layer covers it on the canvas (a nested instance under a clickable
   * row's click target, reached by double-click): the selection stays, as in Figma, so the next double-click goes on
   * into its parts instead of back out to the outer layer.
   */
  const keepSelected = useCallback((picked: Pick, x: number, y: number): Pick => {
    const selected = selectedRef.current;
    // A locked selection (picked in Layers) is not the canvas's to press: the press goes to the layer around it.
    if (picked.kind !== "node" || !selected || partRef.current || selected.src === picked.hit.src || isLockedSrc(selected.src)) return picked;
    const target = deepestAt(picked.element, x, y);
    const onSelected = selected.hosts.some((host) => host.contains(target));
    const coveredBy = picked.hit.hosts.some((outer) => selected.hosts.some((inner) => outer !== inner && outer.contains(inner)));
    return onSelected && coveredBy ? { ...picked, hit: selected } : picked;
  }, []);

  /**
   * Whether a press at `picked` reaches the parts: ⌘ / Ctrl on the selected element (elsewhere ⌘ selects the deepest
   * element, Figma's deep select), or a click inside the owner of the selected part.
   */
  const deepAt = useCallback((picked: Pick, modifier: boolean) => {
    if (picked.kind !== "node") return false;
    const owner = selectedRef.current;
    const onOwner = Boolean(owner && picked.hit.src === owner.src && picked.hit.hosts[0] === owner.hosts[0]);
    return modifier ? onOwner : Boolean(partRef.current && onOwner);
  }, []);

  /**
   * The layer a press at `picked` selects (user, 2026-10-09: "Bấm như Figma"): ⌘ / Ctrl the deepest element under the
   * pointer, else the outermost layer in the current context (clickTarget: the selected layer's siblings, or the frame's
   * top level).
   */
  const targetOf = useCallback((picked: Pick & { kind: "node" }, deep: boolean): FiberHit => (
    deep ? picked.hit : clickTarget(picked.hit, picked.frame, selectedRef.current)
  ), []);

  /**
   * The part a click at `picked` selects: a plain click keeps the selected part when the cursor is on it; `deep` (⌘ /
   * Ctrl, Figma's deep select) goes to the deepest layer under the cursor even inside the selected part (2026-10-27:
   * ⌘-click on a Metric's words with the Metric selected kept the Metric, FW-256).
   */
  const partAt = useCallback((picked: Pick & { kind: "node" }, x: number, y: number, deepSelect = false) => {
    const target = deepestAt(picked.element, x, y);
    // A locked layer's parts (its text, its svg) are not the canvas's to pick (Figma's lock).
    if (insideLocked(target)) return null;
    const current = partRef.current;
    if (!deepSelect && current && current.owner.hosts[0] === picked.hit.hosts[0] && chainHas(picked.hit, target, current)) return current;
    // A section selected: a click on another section selects that one (the same level, as Figma's siblings).
    const live = current ? livePart(picked.hit, current) : null;
    if (live && dataGroupOfPart(live)?.role === "group") {
      const section = sectionPartAtPoint(picked.hit, x, y);
      if (section) return section;
    }
    // The layer under the pointer as Figma's ⌘-click lands on it (UX review 2026-10-27 §2.1: never a DOM part): its
    // text or nested instance, which a data-slot item (a TopNavigation action, user 2026-10-07) or a section's title
    // (a Sidebar section, 2026-10-10) stands for. Nothing of its own there (the owner's padding): null, the owner stays.
    const deep = deepLayerAt(picked.hit, target) ?? deepPartAt(picked.hit, target);
    const layer = dataItemOfPart(deep)?.part ?? groupTitlePartOf(deep) ?? deep;
    return layer && (isLayerPart(layer) || dataItemRootOf(layer) || dataGroupOfPart(layer)) ? layer : null;
  }, []);

  const hoverAt = useCallback(() => {
    const point = pointerRef.current;
    if (!point || toolRef.current !== "select") return;
    // Over the selected element under an outer layer, the hover stays on the selection (as a press would keep it).
    const picked = keepSelected(pick(point.x, point.y), point.x, point.y);
    setPassThrough(picked.kind === "chrome");
    // The outline shows what a press would select (Figma): the click's layer, ⌘ the deepest, ⌘ on the selection a part.
    // A Table's row or cell selected: the row or cell under the pointer (the level a click keeps, Figma).
    const under = picked.kind === "node" ? deepestAt(picked.element, point.x, point.y) : null;
    const level = picked.kind === "node" ? (deepRef.current ? tableDeep(picked.hit, under) : tablePress(partRef.current, under)) : null;
    const nestedUnder = picked.kind === "node" && deepRef.current ? nestedHitAt(picked.hit, under) : null;
    const deepTarget = picked.kind === "node" && deepRef.current ? (nestedUnder && !isLockedSrc(nestedUnder.src) ? nestedUnder : picked.hit) : null;
    const deepLayer = deepTarget && !insideLocked(under) ? deepLayerAt(deepTarget, under) : null;
    const hit = level ?? (picked.kind === "node" ? (deepAt(picked, deepRef.current) ? partAt(picked, point.x, point.y, deepRef.current) ?? picked.hit : deepTarget ? (deepLayer ? dataItemOfPart(deepLayer)?.part ?? groupTitlePartOf(deepLayer) ?? deepLayer : deepTarget) : targetOf(picked, false)) : null);
    // Where a press would drag a layer (a layer on the canvas moves as a frame does): ⌥ shows Figma's duplicate cursor
    // there (select.css), not on a layout's background, which a press marquees, nor with ⌘ (deep select).
    const press = picked.kind === "node" && !deepRef.current && !level && !deepAt(picked, false) ? targetOf(picked, false) : null;
    captureRef.current?.toggleAttribute("data-drags", Boolean(press && (looseFrameOf(press) || pressDrags(press, point.x, point.y))));
    setHoverFrame(picked.kind === "node" || picked.kind === "frame" || picked.kind === "variant" ? picked.frame : null);
    variantHover.set(picked.kind === "variant" ? pickVariant(picked.element, studioStore.getState().selection, deepRef.current ? "deep" : "click") : null);
    if (hit?.fiber !== hoverRef.current?.fiber || hit?.src !== hoverRef.current?.src) {
      hoverRef.current = hit;
      schedule(0);
    }
  }, [pick, schedule, setHoverFrame, setPassThrough, deepAt, partAt, keepSelected, targetOf]);

  const hoverRequest = useRef(0);
  const trackPointer = useCallback((event: PointerEvent | ReactPointerEvent) => {
    pointerRef.current = { x: event.clientX, y: event.clientY };
    deepRef.current = event.metaKey || event.ctrlKey;
    if (hoverRequest.current) return;
    hoverRequest.current = requestAnimationFrame(() => { hoverRequest.current = 0; hoverAt(); });
  }, [hoverAt]);

  const clearHover = useCallback(() => {
    pointerRef.current = null;
    captureRef.current?.removeAttribute("data-drags");
    setHoverFrame(null);
    variantHover.set(null);
    if (hoverRef.current) {
      hoverRef.current = null;
      schedule(0);
    }
  }, [schedule, setHoverFrame]);

  // While the pointer is over frame chrome (labels, frame toolbars) the capture layer lets events through; the
  // viewport listener (capture phase) sees every move and turns the layer back on once the pointer leaves the chrome.
  useEffect(() => {
    if (!viewport || tool !== "select") {
      setPassThrough(false);
      clearHover();
      return undefined;
    }
    const onMove = (event: PointerEvent) => { if (passThroughRef.current) trackPointer(event); };
    const onLeave = () => { setPassThrough(false); clearHover(); };
    viewport.addEventListener("pointermove", onMove, true);
    viewport.addEventListener("pointerleave", onLeave);
    return () => {
      viewport.removeEventListener("pointermove", onMove, true);
      viewport.removeEventListener("pointerleave", onLeave);
    };
  }, [viewport, tool, trackPointer, clearHover, setPassThrough]);

  const choose = useCallback((hit: FiberHit, additive: boolean) => {
    if (additive) {
      // Shift+click adds the layer to the selection or takes it out (the inspector then shows what they share).
      toggleLayer(layerOfHit(hit, world));
      schedule(0);
      return;
    }
    multiSelection.clear();
    selectedRef.current = hit;
    partRef.current = null;
    selectHit(hit, world);
    schedule(0);
  }, [schedule, world]);

  /** Selects a part (deep select): the overlay shows it at once, the store keeps its owner as `src`. */
  const choosePart = useCallback((part: PartHit) => {
    multiSelection.clear();
    selectedRef.current = part.owner;
    partRef.current = part;
    selectPart(part, world);
    schedule(0);
  }, [schedule, world]);

  /**
   * The selection as the canvas draws it now, before a press reads it. A write's remount (a Table cell's edit writes
   * data.ts and the Table draws its rows anew) leaves selectedRef and partRef on removed nodes until the DOM watcher
   * resolves them again (150 ms later; a part not found yet waits up to 700 ms): a click then missed the selected cell's
   * owner and selected the Table, and the double-click went on to its Data-Row instead of editing the text (BACKLOG P3,
   * user 2026-12-17: "sửa lỗi double-click ô Table luôn").
   */
  const liveSelection = useCallback(() => {
    const current = studioStore.getState().selection;
    if (current?.kind !== "node") return;
    const owner = selectedRef.current;
    const part = partRef.current;
    const ownerGone = !owner || !owner.hosts.length || !owner.hosts.every((host) => host.isConnected);
    const partGone = current.part ? !part || !part.element.isConnected : false;
    if (ownerGone || partGone) resolve();
  }, [resolve]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    pressStartRef.current = studioStore.getState().selection;
    if (event.button !== 0 || spaceRef.current) return;
    liveSelection();
    const picked = keepSelected(pick(event.clientX, event.clientY), event.clientX, event.clientY);
    if (picked.kind === "chrome") {
      // Normally unreachable (the layer lets chrome events through); forward the press to the control.
      picked.element.closest<HTMLElement>("button, a[href], [role='button'], [tabindex]")?.click();
      return;
    }
    // A selected frame on a page you made moves with a drag anywhere on it, ⌥ drops a copy (Figma; builder/frameMove.ts);
    // a click without moving picks as it would have (the frame's background: the frame; a layer: its outermost).
    const current = studioStore.getState().selection;
    if (current?.kind === "frame" && !event.shiftKey && !event.metaKey && !event.ctrlKey && (picked.kind === "frame" || picked.kind === "node")) {
      const frame = picked.kind === "frame" ? picked.frame : picked.hit.hosts[0]?.closest("[data-studio-frame]");
      const pickNode = () => { if (picked.kind === "node") choose(targetOf(picked, false), false); };
      if (frame?.getAttribute("data-studio-frame") === current.frameId && pressFrame(event.nativeEvent, current.frameId, pickNode)) return;
    }
    if (picked.kind === "node") {
      if (event.detail <= 1) pressSelectionRef.current = studioStore.getState().selection;
      const deep = event.metaKey || event.ctrlKey;
      // A Table's row or cell selected: a click selects the row or cell under the pointer, the same level (Figma).
      const level = !event.shiftKey && !deep ? tablePress(partRef.current, deepestAt(picked.element, event.clientX, event.clientY)) : null;
      if (level) {
        choosePart(level);
        return;
      }
      // ⌘-click on a cell the Table draws itself: its content, in one click (Figma's deepest layer).
      const drawn = !event.shiftKey && deep ? tableDeep(picked.hit, deepestAt(picked.element, event.clientX, event.clientY)) : null;
      if (drawn) {
        choosePart(drawn);
        return;
      }
      // ⇧+click on another item of the selected item's data slot: it joins the selection (itemSelection.ts; Figma's
      // Shift+click on instances in a slot, 2026-10-10).
      // The press counts wherever it lands inside the item's owner (the layer picked there may be an outer one, an AppShell).
      const under = event.shiftKey && partRef.current ? deepestAt(picked.element, event.clientX, event.clientY) : null;
      if (under && partRef.current && partRef.current.owner.hosts.some((host) => host.contains(under))) {
        const current = studioStore.getState().selection;
        const primaryItem = dataItemRootOf(partRef.current);
        const clicked = dataItemOfPart(deepPartAt(partRef.current.owner, under));
        if (current?.kind === "node" && primaryItem && clicked && clicked.slot.prop === primaryItem.slot.prop) {
          itemSelection.toggle(current, primaryItem.slot.prop, primaryItem.index, clicked.index);
          return;
        }
      }
      // ⌘ / Ctrl+click on the selected element, or a click inside the owner of the selected part: the part under the cursor.
      if (!event.shiftKey && deepAt(picked, deep)) {
        const part = partAt(picked, event.clientX, event.clientY, deep);
        if (part) {
          choosePart(part);
          // A data-slot item (TopNavigation's trailing action) can then be dragged: reorder it, or group it (edit/itemDrag.ts).
          pressDataItem(event.nativeEvent, part, choosePart);
          return;
        }
      }
      // On the selected host, a press on one of its data-slot items drags that item; a click still selects as before.
      const host = selectedRef.current;
      if (!event.shiftKey && !partRef.current && host && picked.hit.src === host.src && picked.hit.hosts[0] === host.hosts[0]) {
        const part = partAt(picked, event.clientX, event.clientY);
        if (part && pressDataItem(event.nativeEvent, part, choosePart, () => choose(picked.hit, false))) return;
      }
      // Figma's click: the outermost layer in the current context; ⌘ / Ctrl the deepest (⇧ adds either one). The deepest
      // is the innermost written layer under the pointer, even one a row's data passes in (an Avatar built for a
      // ListItem's leading, whose row covers it on the canvas: nestedHitAt), not only the row itself (2026-10-10).
      const pointed = deepestAt(picked.element, event.clientX, event.clientY);
      const nested = deep ? nestedHitAt(picked.hit, pointed) : null;
      const target = deep ? (nested && !isLockedSrc(nested.src) ? nested : picked.hit) : targetOf(picked, false);
      // ⌘ goes on into the instance, as Figma's deep select: its text or nested instance under the pointer (2026-10-13).
      // Nothing inside a locked layer is picked as a part either (its text, its svg).
      const layer = deep && !event.shiftKey && !insideLocked(pointed) ? deepLayerAt(target, pointed) : null;
      if (layer) {
        // A row of a data slot (a Sidebar's Menu-Item) or a section's title is the layer, as a ⌘-click on its owner gives.
        choosePart(dataItemOfPart(layer)?.part ?? groupTitlePartOf(layer) ?? layer);
        return;
      }
      // A layer on the canvas (<Layer>, Figma's; user 2026-11-20) moves on the board as a frame does (its Layer's x / y,
      // smart guides to the frames beside it, ⌥ a copy: builder/frameMove.ts); a click without moving still selects it.
      // Several layers selected: they drag together (edit/drag.ts), however many of them are on the canvas.
      const loose = !event.shiftKey && !multiSelection.get().length ? looseFrameOf(target) : null;
      if (loose && pressFrame(event.nativeEvent, loose, () => choose(target, false))) return;
      // A press can drag the layer (Figma; edit/drag.ts): inside the selected layer it drags that one, and a click
      // without moving still selects the layer the click picks.
      if (pressLayer(event.nativeEvent, target, () => choose(target, event.shiftKey))) return;
      choose(target, event.shiftKey);
      return;
    }
    pressSelectionRef.current = null;
    if (picked.kind === "variant") {
      // A variant of the Main component frame, or one of its layers (⌘ / Ctrl: the deepest); outside the cells, the frame.
      multiSelection.clear();
      const next = pickVariant(picked.element, studioStore.getState().selection, event.metaKey || event.ctrlKey ? "deep" : "click");
      studioStore.setState({ selection: next ?? { kind: "frame", frameId: MAIN_FRAME } });
      return;
    }
    if (picked.kind === "frame") {
      const selectFrame = () => {
        multiSelection.clear();
        const frameId = picked.frame.getAttribute("data-studio-frame");
        if (frameId) studioStore.setState({ selection: { kind: "frame", frameId } });
        // The Docs frame reads at 100%: a click on it below that opens it at 100%, top-aligned (user, 2026-10-07).
        if ((frameId === "docs" || frameId === "guidelines" || frameId?.startsWith("props:")) && getViewport().zoom < 1 - 1e-3) canvasApi.zoomToRead(picked.frame.getBoundingClientRect());
      };
      // A drag on a frame's background draws a marquee (Figma; edit/marquee.ts); a click selects the frame.
      if (startMarquee(event.nativeEvent, selectFrame)) return;
      selectFrame();
      return;
    }
    // Empty canvas: a drag draws a marquee (Figma; Space, the Hand tool and scrolling pan), a click clears the selection.
    // From the empty canvas the marquee selects frames (Figma's), as ⌘A does with no layer selected.
    if (startMarquee(event.nativeEvent, () => { multiSelection.clear(); studioStore.setState({ selection: null }); }, "board")) return;
    // Otherwise (never in the Select tool today): drag pans; a click without movement clears the selection.
    const start = { x: event.clientX, y: event.clientY };
    canvasApi.startPan(event.nativeEvent);
    const stop = () => {
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", stop, true);
      window.removeEventListener("blur", stop);
    };
    const onUp = (up: PointerEvent) => {
      stop();
      if (Math.hypot(up.clientX - start.x, up.clientY - start.y) < 4) {
        multiSelection.clear();
        studioStore.setState({ selection: null });
      }
    };
    window.addEventListener("pointerup", onUp, true);
    // A release outside the window or a cancelled pointer never reaches pointerup.
    window.addEventListener("pointercancel", stop, true);
    window.addEventListener("blur", stop);
  };

  /**
   * Right-click: the canvas menu for the selected element (kept when the pointer is on it, else the element there); on a
   * frame's empty area its frame menu, on the empty canvas the canvas menu (E2E ST-04).
   */
  const onContextMenu = (event: MenuPress) => {
    event.preventDefault();
    // A Screen's dashed "Add Top / Bottom Navigation" (runtime PartPlaceholder) has no menu of its own and sits over the
    // Screen's edge: a right-click there is the layer's under it, as Figma's always is (FW-177).
    const picked = pick(event.clientX, event.clientY, PLACEHOLDER);
    if (picked.kind === "frame" || picked.kind === "variant") {
      const frameId = picked.frame.getAttribute("data-studio-frame");
      if (frameId) openFrameMenu(event.clientX, event.clientY, frameId);
      return;
    }
    if (picked.kind === "empty") { openEmptyCanvasMenu(event.clientX, event.clientY); return; }
    if (picked.kind !== "node") return;
    const current = studioStore.getState().selection;
    const selectedHost = selectedRef.current?.hosts;
    const onSelected = current?.kind === "node" && !current.part && Boolean(selectedHost?.some((host) => host.contains(picked.element)));
    const onExtra = extrasRef.current.some((extra) => extra.hosts.some((host) => host.contains(picked.element)));
    if (!onSelected && !onExtra) choose(targetOf(picked, event.metaKey || event.ctrlKey), false);
    const selection = studioStore.getState().selection;
    // "Select layer": the layers under the pointer as Layers lists them, from the one under it out to the frame's.
    const path = layersAt(picked.hit, picked.frame);
    const selected = selectedRef.current;
    const layers = (path ? path.path.slice(path.root + 1) : [picked.hit]).reverse().slice(0, 12).map((hit) => ({
      // As Layers shows it: its name (select/layerMeta.ts), a shape's icon, a frame's #, an instance's ◇ (layerNames.ts).
      name: displayName(hit.name, hit.props, hit.src),
      icon: layerIcon(hit.name, hit.props, hit.isComponent),
      selected: Boolean(selected && sameElement(hit, selected)),
      select: () => choose(hit, false),
    }));
    if (selection?.kind === "node") openCanvasMenu(event.clientX, event.clientY, selection, layers);
  };
  // Over frame chrome the capture layer lets the pointer through (setPassThrough), so a right-click on a placeholder
  // reaches the placeholder itself: it is handed back here.
  const contextMenuRef = useRef(onContextMenu);
  contextMenuRef.current = onContextMenu;
  useEffect(() => {
    if (!world) return;
    const onPlaceholderMenu = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest(PLACEHOLDER)) return;
      event.stopPropagation();
      contextMenuRef.current(event);
    };
    world.addEventListener("contextmenu", onPlaceholderMenu, true);
    return () => world.removeEventListener("contextmenu", onPlaceholderMenu, true);
  }, [world]);

  const onDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    liveSelection();
    const picked = keepSelected(pick(event.clientX, event.clientY), event.clientX, event.clientY);
    if (picked.kind === "variant") {
      // One level into the selected variant, towards the pointer (Figma's double-click).
      const next = pickVariant(picked.element, studioStore.getState().selection, "drill");
      if (next) studioStore.setState({ selection: next });
      return;
    }
    if (picked.kind !== "node" || event.shiftKey) return;
    // A double-click on the selected vector edits its points (Figma's).
    if (selectedRef.current && picked.hit.src === selectedRef.current.src && startVectorEdit(selectedRef.current)) return;
    // A resize handle's double-click (Hug) is ResizeLayer's.
    if (event.target instanceof Element && event.target.closest(".studio-resize__handle, .studio-resize__cover")) return;
    // Whether `hit` was the selection before this double-click began (not one its first click made).
    const selectedBefore = (hit: FiberHit) => {
      const start = sequenceStartRef.current;
      return start?.kind === "node" && !start.part && start.src === hit.src;
    };
    // Figma's double-click: one level in, from the selected layer to its child under the pointer. Landing on a text
    // layer selects it and the next double-click edits its words, as in an instance (user 2026-12-15: "bấm double vào
    // text bên trong 1 frame nó thành edit text chứ không phải chọn layer text đó").
    const selected = selectedRef.current;
    // A Table: Table → Data-Row → Cell → its Content (table/tableSelect.ts), then the text as below.
    if (!(event.metaKey || event.ctrlKey)) {
      const step = tableDrill(selected, partRef.current, deepestAt(picked.element, event.clientX, event.clientY));
      if (step && "edit" in step) {
        if (tryStartTextEdit(event.clientX, event.clientY, picked.hit.src)) return;
      } else if (step) {
        if ("part" in step) choosePart(step.part);
        else choose(step.hit, false);
        showDesignTab();
        return;
      }
    }
    if (!partRef.current && selected && !(event.metaKey || event.ctrlKey)) {
      const inner = layerInside(picked.hit, picked.frame, selected);
      if (inner) {
        choose(inner, false);
        showDesignTab();
        return;
      }
    }
    /**
     * Into the element under the pointer, as ⌘-click goes (UX review 2026-10-27 §2.1; Figma: the double-click reaches the
     * text, the next one edits it): a text layer's own words edit in place; an instance's text or nested instance under
     * the pointer is selected (an item's text its item, a section title's its Section-Title), never a DOM part with a
     * CSS panel; words the element draws with no layer of their own (an HTML element's) edit in place.
     */
    const enter = (hit: FiberHit, target: Element) => {
      if (TEXT_LAYER.test(hit.name) && tryStartTextEdit(event.clientX, event.clientY, hit.src)) return;
      const layer = hit.isComponent && !insideLocked(target) ? deepLayerAt(hit, target) : null;
      if (layer) {
        choosePart(dataItemOfPart(layer)?.part ?? groupTitlePartOf(layer) ?? layer);
        return;
      }
      tryStartTextEdit(event.clientX, event.clientY, hit.src);
    };
    // On a component that was already selected (or one of its parts): one level in, like Figma — the nested instance
    // written in the source under the cursor first (editable), else the layer inside it as ⌘-click finds it.
    const before = pressSelectionRef.current;
    const owner = selectedRef.current;
    if (before?.kind === "node" && before.src === picked.hit.src && owner && owner.hosts[0] === picked.hit.hosts[0]) {
      const target = deepestAt(picked.element, event.clientX, event.clientY);
      const current = partRef.current;
      // From a section: the row or the Section-Title under the pointer (not the section's inner wrappers). The canvas may
      // have drawn the section again since it was selected: found again from its path.
      const fromSection = before.part && current ? livePart(picked.hit, current) : null;
      if (fromSection && dataGroupOfPart(fromSection)?.role === "group") {
        // The owner as drawn now (the part keeps the one it was selected on, which the canvas may have drawn anew).
        const row = rowPartAtPoint(picked.hit, event.clientX, event.clientY);
        if (row) {
          choosePart(row);
          return;
        }
      }
      if (before.part && current) {
        // A data item or a Section-Title selected (a Sidebar row): its text next, as the double-click that selected it
        // promised (Figma's text layer inside the instance), not its own frame again.
        const live = livePart(picked.hit, current);
        const unit = live && (dataItemRootOf(live) || dataGroupOfPart(live)?.role === "title") ? live : null;
        if (unit && tryStartTextEdit(event.clientX, event.clientY, picked.hit.src)) return;
        // The layer under the pointer as ⌘-click finds it (UX review 2026-10-27 §2.1): the selected text edits its words
        // in place (Figma's second double-click; words from data say where they are edited, edit/textEdit.ts); a text or
        // nested instance inside the selected part, or beside it, is selected; a DOM part (div, span) never is.
        const layer = live && !insideLocked(target) ? deepLayerAt(picked.hit, target) : null;
        if (layer && live && samePart(layer, live)) {
          tryStartTextEdit(event.clientX, event.clientY, picked.hit.src);
          return;
        }
        if (layer) {
          // A text inside a data item or a section's title stands for that item (Figma's nested instance in the slot),
          // unless the item is the selected part already: then the layer itself, one level in.
          const unitOf = dataItemOfPart(layer)?.part ?? groupTitlePartOf(layer) ?? layer;
          choosePart(live && samePart(unitOf, live) ? layer : unitOf);
          return;
        }
        // Nothing of its own under the pointer: the words the owner draws there (a row's label from data).
        tryStartTextEdit(event.clientX, event.clientY, picked.hit.src);
        return;
      }
      const nested = picked.hit.isComponent ? nestedHitAt(picked.hit, target) : null;
      if (nested) {
        choose(nested, false);
        showDesignTab();
        return;
      }
      // A component that draws sections (a Sidebar's `sections`): the section under the pointer first, then its rows.
      const section = picked.hit.isComponent ? sectionPartAtPoint(picked.hit, event.clientX, event.clientY) : null;
      if (section) {
        choosePart(section);
        showDesignTab();
        return;
      }
      // A data-slot item under the cursor (a crumb, a tab, a Sidebar row): Figma's nested instance in the slot comes
      // before its text, which the next double-click edits (user, 2026-10-10: "click nhiều lần còn chưa click vào được").
      const item = picked.hit.isComponent ? dataItemOfPart(deepPartAt(picked.hit, target)) : null;
      if (item) {
        choosePart(item.part);
        showDesignTab();
        return;
      }
      // A text layer this double-click's first click selected (a Screen's own text) stays selected, not edited; the
      // next double-click or Enter edits it (user 2026-12-15, as above).
      if (!(TEXT_LAYER.test(picked.hit.name) && !selectedBefore(picked.hit))) enter(picked.hit, target);
      showDesignTab();
      return;
    }
    choose(picked.hit, false);
    showDesignTab();
    if (TEXT_LAYER.test(picked.hit.name) && !selectedBefore(picked.hit)) return;
    // The first click of the double-click already selected the element: one level into it, or its own words in place.
    // The canvas keeps the keyboard focus (UX review 2026-10-27 §2.2): no jump to the Inspector's Text field.
    enter(picked.hit, deepestAt(picked.element, event.clientX, event.clientY));
  };

  // Escape → parent (then the frame, then nothing); Enter → its child layers (Figma). Space is tracked for Space+drag panning.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === " " && !isTypingTarget(event.target)) spaceRef.current = true;
      if ((event.key === "Meta" || event.key === "Control") && !deepRef.current) { deepRef.current = true; hoverAt(); }
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || isTypingTarget(event.target)) return;
      const state = studioStore.getState();
      if (state.presenting || state.selection?.kind !== "node") return;
      const current = state.selection;
      // A layer inside a nested instance (a Badge's label) → that instance, one level up as in Figma.
      const nestedPart = event.key === "Escape" && current.part && partRef.current ? livePart(partRef.current.owner, partRef.current) : null;
      const parentLayer = nestedPart && !dataItemRootOf(nestedPart) ? parentLayerOf(nestedPart) : null;
      if (parentLayer && !dataItemOfPart(nestedPart)) {
        event.preventDefault();
        multiSelection.clear();
        choosePart(parentLayer);
        return;
      }
      // A Table's content → its Cell → its Data-Row (then the Table, as any part goes to its owner).
      const up = event.key === "Escape" ? tableUp(selectedRef.current, partRef.current) : null;
      if (up) {
        event.preventDefault();
        multiSelection.clear();
        choosePart(up.part);
        return;
      }
      // A layer inside a data item (a Sidebar row's button or label) → the item, one level up as in Figma.
      const selectedPart = partRef.current ? livePart(partRef.current.owner, partRef.current) : null;
      const item = event.key === "Escape" && current.part && selectedPart ? dataItemOfPart(selectedPart) : null;
      if (item && selectedPart && !dataItemRootOf(selectedPart)) {
        event.preventDefault();
        multiSelection.clear();
        choosePart(item.part);
        return;
      }
      // A Sidebar row or Section-Title → its section (Figma's parent frame in the slot), then the section → the Sidebar.
      const section = event.key === "Escape" && current.part && selectedPart && (dataItemRootOf(selectedPart) || dataGroupOfPart(selectedPart)?.role === "title")
        ? groupPartAt(selectedPart.owner, selectedPart.element) : null;
      if (section && selectedPart && section.element !== selectedPart.element) {
        event.preventDefault();
        multiSelection.clear();
        choosePart(section);
        return;
      }
      if (event.key === "Escape" && current.part) {
        // A part → its owner.
        event.preventDefault();
        multiSelection.clear();
        partRef.current = null;
        studioStore.setState({ selection: withoutPart(current) });
        schedule(0);
      } else if (event.key === "Escape") {
        event.preventDefault();
        const hit = selectedRef.current;
        const frame = frameElement(world, current.frameId);
        // Several layers selected: their common parent (Figma), the first ancestor holding every one of them.
        const others = world ? multiSelection.get().map((layer) => findBySrc(world, layer.src)[layer.instance]).filter((other): other is FiberHit => Boolean(other)) : [];
        const holdsAll = (candidate: FiberHit) => others.every((other) => other.hosts.every((host) => candidate.hosts.some((owner) => owner.contains(host))));
        let parent = hit ? parentHit(hit, frame) : null;
        while (parent && others.length && !holdsAll(parent)) parent = parentHit(parent, frame);
        if (parent && parent.hosts.length && (!frame || frame.contains(parent.hosts[0]))) choose(parent, false);
        else {
          multiSelection.clear();
          studioStore.setState({ selection: current.frameId ? { kind: "frame", frameId: current.frameId } : null });
        }
      } else if (event.key === "Enter") {
        const target = event.target instanceof Element ? event.target : null;
        if (target?.closest("button, a[href], [role='button'], [role='tab'], [role='treeitem'], [role='radio'], [role='option'], [role='menuitem']")) return;
        // A vector: Enter edits its points (Figma's vertex edit, VectorHandles.tsx).
        if (!partRef.current && startVectorEdit(selectedRef.current)) { event.preventDefault(); return; }
        // A text layer (its source holds only text): Enter edits it, text selected (Figma).
        if (!partRef.current && startTextEditOnSelection()) { event.preventDefault(); return; }
        // A text layer inside an instance (its owner's prop or text child): Enter edits it in place too.
        // The part as drawn now (an edit draws the instance anew; the part kept its old node).
        const current = partRef.current ? livePart(selectedRef.current ?? partRef.current.owner, partRef.current) ?? partRef.current : null;
        const textPart = current && !current.isComponent && ownsText(current.element) ? current : null;
        if (textPart && startTextEditOnPart(textPart.element, textPart.owner.src)) { event.preventDefault(); return; }
        const hit = selectedRef.current;
        const part = partRef.current;
        // An element → all its child layers (Figma's Select children); a part or an instance without child layers → one
        // level in: its first text, nested instance or data item (select/layerParts.ts), never a DOM part (UX review
        // 2026-10-27 §2.1: Enter ×3 on a MetricCard gave "Card · part", "div · part", "div · part").
        const kids = hit && !part ? childHits(hit).filter((candidate) => candidate.hosts.length) : [];
        const child = kids[0] ?? null;
        if (child && kids.length > 1) {
          event.preventDefault();
          const world = canvasApi.getWorldElement();
          selectLayers(layerOfHit(child, world), kids.slice(1).map((kid) => layerOfHit(kid, world)));
        } else if (child) {
          event.preventDefault();
          choose(child, false);
        } else if (hit && part?.fiber) {
          const from = current ?? part;
          const first = firstLayerPart(from.owner, from.fiber);
          if (first) { event.preventDefault(); choosePart(first); }
        } else if (hit?.fiber && hit.isComponent) {
          const first = firstLayerPart(hit, hit.fiber);
          if (first) { event.preventDefault(); choosePart(first); }
        }
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === " ") spaceRef.current = false;
      if ((event.key === "Meta" || event.key === "Control") && deepRef.current) { deepRef.current = false; hoverAt(); }
    };
    const onBlur = () => { spaceRef.current = false; deepRef.current = false; };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [world, choose, choosePart, schedule, hoverAt]);

  useEffect(() => () => {
    // StrictMode re-runs effects: reset the handles so the next schedule() requests a frame again.
    cancelAnimationFrame(frameRequest.current);
    cancelAnimationFrame(hoverRequest.current);
    frameRequest.current = 0;
    hoverRequest.current = 0;
    hoverFrameRef.current?.removeAttribute("data-studio-hover");
    hoverFrameRef.current = null;
  }, []);

  const style = (box: Box) => ({ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h });
  const { hover, selected } = overlay;
  const option = useOptionHeld();
  return (
    // The name tags and the size pill show while ⌥ is held (select.css), not on every selection.
    <div ref={rootRef} className="studio-selection" aria-hidden="true" data-option={option ? "" : undefined}>
      <SpacingLayer
        areas={overlay.spacing}
        owner={overlay.spacingOwner}
        interactive={tool === "select" && !presenting}
        viewport={viewport}
        onPassPointerDown={onPointerDown}
        onPassPointerMove={trackPointer}
        onPassDoubleClick={onDoubleClick}
        onPassContextMenu={onContextMenu}
        onPreview={schedule}
      />
      {/* Figma's crop on a selected layer whose image fill is in Crop mode (F8b, draw/CropHandles.tsx). */}
      <CropHandles
        box={overlay.selected}
        hit={overlay.selected && !partRef.current && !overlay.extras.length && selectedRef.current?.src === overlay.selected.src ? selectedRef.current : null}
        interactive={tool === "select" && !presenting}
        viewport={viewport}
      />
      {/* The Scale tool's corners (K, draw/ScaleHandles.tsx): drag one to scale the layer and all in it. */}
      <ScaleHandles
        box={overlay.selected && !partRef.current && selectedRef.current?.src === overlay.selected.src ? (overlay.extras.length ? unionBox([overlay.selected, ...overlay.extras]) : overlay.selected) : null}
        interactive={tool === "scale" && !presenting}
        viewport={viewport}
      />
      {/* Figma's arc handles on a selected ellipse (Sweep, Start, Ratio), above the resize handles. */}
      <ArcHandles
        box={overlay.selected}
        hit={overlay.selected && !partRef.current && !overlay.extras.length && selectedRef.current?.src === overlay.selected.src ? selectedRef.current : null}
        interactive={tool === "select" && !presenting}
        viewport={viewport}
      />
      {/* Figma's vertex edit on a vector (Enter): its points and handles, the resize handles away meanwhile. */}
      <VectorHandles hit={overlay.selected && !partRef.current && !overlay.extras.length && selectedRef.current?.src === overlay.selected.src ? selectedRef.current : null} viewport={viewport} />
      {/* Figma's rotate handles, just outside the corners of a selected frame or shape (⇧ 15° steps). */}
      <RotateHandles
        box={overlay.selected}
        hit={overlay.selected && !partRef.current && !overlay.extras.length && selectedRef.current?.src === overlay.selected.src ? selectedRef.current : null}
        interactive={tool === "select" && !presenting}
        viewport={viewport}
      />
      <ResizeLayer
        box={overlay.selected}
        // One element: parts (deep select) are read-only and a Shift multi-selection has no one size.
        hit={overlay.selected && !partRef.current && !overlay.extras.length && selectedRef.current?.src === overlay.selected.src && vectorEdit?.src !== overlay.selected.src ? selectedRef.current : null}
        // Crop mode (F8b) has its own corners where these are.
        interactive={tool === "select" && !presenting && !cropActive}
        viewport={viewport}
        onPassContextMenu={onContextMenu}
      />
      {overlay.instances.map((box, index) => <div key={`i${index}`} className="studio-selection__outline" data-kind="instance" style={style(box)} />)}
      {overlay.extras.map((box, index) => <div key={`e${index}`} className="studio-selection__outline" data-kind="extra" style={style(box)} />)}
      {/* Several layers: Figma's box around them all (align and distribute work to it, edit/alignLayers.ts). */}
      {overlay.extras.length && overlay.selected ? <div className="studio-selection__outline" data-kind="union" style={style(unionBox([overlay.selected, ...overlay.extras]))} /> : null}
      {overlay.items.map((box, index) => <div key={`i${index}`} className="studio-selection__outline" data-kind="extra-item" style={style(box)} />)}
      {overlay.owner ? <div className="studio-selection__outline" data-kind="owner" style={style(overlay.owner)} /> : null}
      {hover ? (
        <div className="studio-selection__outline" data-kind="hover" data-component={hover.component} style={style(hover)}>
          <span className="studio-selection__tag" data-place={hover.y < 24 ? "below" : "above"}>
            <span className={typographyStyles["Caption/Medium"]}>{hover.name}</span>
            {hover.meta.startsWith("in ") ? <span className={`studio-selection__tag-src ${typographyStyles["Caption/Regular"]}`}>{hover.meta}</span> : null}
          </span>
        </div>
      ) : null}
      {selected ? (
        <div className="studio-selection__outline" data-kind="selected" data-component={selected.component} style={style(selected)}>
          <span className="studio-selection__tag" data-place={selected.y < 24 ? "below" : "above"}>
            <span className={typographyStyles["Caption/Medium"]}>{selected.name}</span>
            {selected.meta ? <span className={`studio-selection__tag-src ${typographyStyles["Caption/Regular"]}`}>{selected.meta}</span> : null}
          </span>
        </div>
      ) : null}
      {tool === "select" && !presenting ? (
        <div
          ref={captureRef}
          className="studio-selection__capture"
          onPointerDown={onPointerDown}
          onMouseDown={(event) => { if (event.detail <= 1) sequenceStartRef.current = pressStartRef.current; }}
          onPointerMove={trackPointer}
          // The pointer moved onto chrome over the canvas (frame labels, zoom, status, toolbars): no stale hover.
          onPointerLeave={() => { if (!passThroughRef.current) clearHover(); }}
          onDoubleClick={onDoubleClick}
          onContextMenu={onContextMenu}
        />
      ) : null}
    </div>
  );
}

/**
 * Whether ⌥ (Alt) is held: the selection's name tag and size pill show only then (user 2026-11-29: "Bỏ các badge kích
 * thước và tên element khi chọn cho đỡ rối", "chỉ hiện khi giữ option"). Leaving the window lets go.
 */
function useOptionHeld(): boolean {
  const [held, setHeld] = useState(false);
  // The viewport carries it too: frame names show Figma's duplicate cursor while ⌥ is held (select.css).
  useEffect(() => {
    const viewport = canvasApi.getViewportElement();
    viewport?.toggleAttribute("data-studio-option", held);
    return () => viewport?.removeAttribute("data-studio-option");
  }, [held]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => setHeld(event.type === "keydown" ? event.key === "Alt" || event.altKey : event.altKey && event.key !== "Alt");
    const letGo = () => setHeld(false);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
    window.addEventListener("blur", letGo);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
      window.removeEventListener("blur", letGo);
    };
  }, []);
  return held;
}
