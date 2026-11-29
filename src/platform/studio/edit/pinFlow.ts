import { announceEditStatus, applyEdit, parseSrc, studioApi } from "../api";
import { loadEngine } from "../builder/engine";
import { canvasApi, getViewport } from "../canvas/viewport";
import { multiSelection } from "../select/multiSelection";
import { findBySrc } from "../select/picker";
import { expectRender, renderedNow } from "../select/remap";
import { flushStudioStore, studioStore } from "../store";
import type { SourceElement, StudioSelection } from "../types";
import type { NodeSelection } from "./arrange";
import { pinPlan } from "./autoLayoutPlan";
import { layerHolderOf, layerKidsOf } from "./freeBlock";

/*
 * Figma's frame without auto layout holds every layer at X / Y, so any of them drags anywhere in it. A Box (Zen's frame
 * without auto layout: a Stack or Grid is one with it) or a Screen without a layout root may still hold layers in flow
 * (put there before it held floating ones, wrapped, pasted), which a drag only reordered. Now a drag of one pins them
 * (user 2026-11-29: "Khi frame không có auto layout tôi k di chuyển các element bên trong tự do như figma được?"): each
 * flow layer floats where it shows, the dragged one where it is dropped, layers that float already stay; one write, one
 * ⌘Z. Layers in a Stack or Grid still reorder.
 */

/** The frame a flow layer is pinned in: its layer (src), its element on the canvas and the block its layers float in. */
export type PinFrame = { src: string; host: HTMLElement; block: HTMLElement };

/** A page's layout root on a Screen (a new page's body Stack, an AppShell): it keeps its place, as before. */
const LAYOUT_ROOTS = new Set(["Stack", "Grid", "AppShell"]);

/**
 * The frame without auto layout `host` sits in flow in, or null: `host` floats already, or its parent is auto layout,
 * a layer's own floating Box, a component's part, or a Screen whose one layer is its layout root.
 */
export function pinFrameOf(host: HTMLElement): PinFrame | null {
  const parent = host.parentElement;
  const block = host.offsetParent;
  if (!parent || !(block instanceof HTMLElement) || host.dataset.position === "absolute") return null;
  if (parent.dataset.zenName === "Box" && parent.dataset.zenSrc) {
    // A Box that only floats one layer is that layer's place, which floatOf (edit/drag.ts) moves.
    if (parent.dataset.position === "absolute" && parent.children.length === 1) return null;
    return { src: parent.dataset.zenSrc, host: parent, block };
  }
  const screen = parent.closest<HTMLElement>(".studio-builder-screen");
  if (!screen?.dataset.zenSrc || layerHolderOf(screen) !== parent) return null;
  const kids = layerKidsOf(parent);
  if (kids.length === 1 && LAYOUT_ROOTS.has(host.dataset.zenName ?? "")) return null;
  return { src: screen.dataset.zenSrc, host: screen, block };
}

const fail = (message: string) => { announceEditStatus({ kind: "error", message, at: Date.now() }); return false; };

/** Its width / height sized by the flow: written "fill", or as wide / tall as the block's content box. */
function filled(element: SourceElement, size: number, content: number, axis: "width" | "height") {
  return element.attributes.some((attr) => attr.kind === "string" && attr.name === axis && attr.value === "fill") || Math.abs(size - content) < 0.5;
}

/**
 * Pins `frame`'s flow layers where they show and puts `layer` at `place` (px in the frame's block), one write. A layer
 * the flow sized keeps the size it shows (Figma: Fill becomes Fixed once it floats). False when nothing was written.
 */
export async function pinAndPlace(frame: PinFrame, layer: NodeSelection, place: { x: number; y: number }): Promise<boolean> {
  const at = parseSrc(frame.src);
  const world = canvasApi.getWorldElement();
  if (!at || !world) return false;
  const element = await studioApi.element(at.file, at.loc).catch(() => null);
  if (!element?.range) return fail(`${layer.name} could not be moved: its frame is not there any more`);
  const { zoom } = getViewport();
  const { block } = frame;
  const origin = block.getBoundingClientRect();
  const style = getComputedStyle(block);
  const content = { width: block.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight), height: block.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) };
  const layers: Array<Parameters<typeof pinPlan>[0][number]> = [];
  let dragged = -1;
  for (const child of element.children) {
    if (child.kind === "text" && !child.value.trim()) continue;
    if (child.kind !== "element") return fail("The frame holds a list or code (a .map, a condition): place its layers in the code");
    const src = `${at.file}:${child.loc}`;
    const childElement = await studioApi.element(at.file, child.loc).catch(() => null);
    const host = findBySrc(world, src).map((hit) => hit.hosts.find((node): node is HTMLElement => node instanceof HTMLElement)).find((node) => node && frame.host.contains(node));
    if (!childElement || !host) return fail(`${childElement?.name ?? "A layer"} in the frame is not drawn right now (hidden?): show it, then try again`);
    const rect = host.getBoundingClientRect();
    const box = { x: (rect.left - origin.left) / zoom - block.clientLeft, y: (rect.top - origin.top) / zoom - block.clientTop, w: rect.width / zoom, h: rect.height / zoom };
    if (src === layer.src) dragged = layers.length;
    layers.push({
      box: src === layer.src ? { ...box, x: place.x, y: place.y } : box,
      name: childElement.name,
      floatWrapper: false,
      floating: host.dataset.position === "absolute",
      fill: { width: filled(childElement, box.w, content.width, "width"), height: filled(childElement, box.h, content.height, "height") },
    });
  }
  if (dragged < 0) return fail(`${layer.name} is not a layer of its frame any more`);
  const engine = await loadEngine();
  const source = await studioApi.source(at.file);
  let code: string;
  try {
    code = engine.relayoutCode(source.content, element.range, pinPlan(layers));
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
  const before = renderedNow(world);
  const response = await applyEdit({ file: at.file, loc: at.loc, name: element.name, ops: [{ op: "replaceElement", code }], hash: element.hash }, `Move ${layer.name} · X ${Math.round(place.x)}, Y ${Math.round(place.y)}`);
  if (!response.ok) return false;
  // The moved layer stays selected: the frame's child it became, or the layer in the Box that floats it.
  const frameLoc = response.inserted?.loc ?? at.loc;
  const after = await studioApi.element(response.file, frameLoc).catch(() => null);
  const kid = after?.children.filter((child) => child.kind === "element")[dragged];
  let loc = kid?.kind === "element" ? kid.loc : null;
  if (loc && layers[dragged].name !== "Box") {
    const wrapper = await studioApi.element(response.file, loc).catch(() => null);
    const inner = wrapper?.name === "Box" ? wrapper.children.find((child) => child.kind === "element") : null;
    if (inner?.kind === "element") loc = inner.loc;
  }
  if (!loc) return true;
  const next: StudioSelection = { ...layer, kind: "node", src: `${response.file}:${loc}` };
  multiSelection.clear();
  expectRender(next, before, () => undefined, 1500);
  studioStore.setState({ selection: next });
  flushStudioStore();
  return true;
}
