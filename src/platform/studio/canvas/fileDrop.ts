import { announceEditStatus } from "../api";
import { placePictureAt, placeSvgAt } from "../draw/drawTool";
import { picturesOf } from "../draw/placeImage";
import { isSvgFile, MAX_SVG_VECTORS, svgVectors, type SvgImport } from "../draw/svgModel";
import { dropComputerPictures } from "../edit/assets/assets";
import { setImagePaste, setSvgPaste } from "../edit/clipboard";
import { canEdit, studioStore } from "../store";
import { canvasApi, getViewport } from "./viewport";

/*
 * Pictures from the computer onto the canvas (Studio parity F8), as Figma takes them: files dropped on a frame of a page
 * you made are uploaded and placed where they fell, side by side; pasted ones go in the middle of the selected frame
 * (or the frame in view). Each is a Rectangle with the image fill (draw/drawTool.ts placePictureAt), one edit each; an
 * SVG is a frame of vector layers instead (placeSvgAt; user 2026-12-03: "cho phép copy hoặc kéo svg vào canvas"). On a
 * repo page (example or template code) a dropped photo is saved in the repo first (src/assets/media), then lands as a
 * library photo: on an Avatar or Image its picture, elsewhere a new Image (edit/assets/assets.ts dropComputerPictures).
 */

const GAP = 16;
const say = (message: string) => announceEditStatus({ kind: "error", message, at: Date.now() });
const hasFiles = (event: DragEvent) => [...(event.dataTransfer?.types ?? [])].includes("Files");

/**
 * An SVG file's vector layers, or null when it goes as a picture: it does not read, has nothing to draw or more shapes
 * than one frame takes (MAX_SVG_VECTORS), said on the status line.
 */
async function svgOf(file: File): Promise<SvgImport | null> {
  const svg = svgVectors(await file.text(), file.name.replace(/\.svg$/i, "") || "SVG");
  if ("error" in svg) { say(`${file.name}: ${svg.error} · placed as a picture`); return null; }
  if (svg.vectors.length > MAX_SVG_VECTORS) { say(`${file.name}: ${svg.vectors.length} shapes (the most is ${MAX_SVG_VECTORS}) · placed as a picture`); return null; }
  return svg;
}

/** Places `files`' pictures from the screen point `at`, each beside the last (or each centred there: a paste); SVGs first, as vectors. */
async function placeFiles(files: readonly File[], at: { x: number; y: number }, center: boolean, where: string) {
  if (!canEdit()) { say("View only"); return; }
  const others: File[] = [];
  const vectors: SvgImport[] = [];
  for (const file of files) {
    const svg = isSvgFile(file) ? await svgOf(file) : null;
    if (svg) vectors.push(svg);
    else others.push(file);
  }
  let x = at.x;
  for (const svg of vectors) {
    const placed = await placeSvgAt(svg, { x, y: at.y }, center);
    if (!placed) { say(`${where} on a frame · F draws a frame`); return; }
    x += (svg.width + GAP) * (center ? 0 : getViewport().zoom || 1);
  }
  const pictures = others.length ? await picturesOf(others) : [];
  for (const picture of pictures) {
    const placed = await placePictureAt(picture, { x, y: at.y }, center);
    if (!placed) { say(`${where} on a frame · F draws a frame`); return; }
    x += (picture.width + GAP) * (center ? 0 : getViewport().zoom || 1);
  }
}

/**
 * Listens for files dragged over the canvas (and pasted pictures) while a page is open; returns the cleanup. On the
 * window, so it holds however the canvas mounts; only a drag over the canvas is taken.
 */
export function installFileDrop(localPage: string | null): () => void {
  setImagePaste(localPage ? pastePictures : null);
  setSvgPaste(localPage ? pasteSvgMarkup : null);
  const overCanvas = (event: DragEvent) => {
    const viewport = canvasApi.getViewportElement();
    return hasFiles(event) && event.target instanceof Node && Boolean(viewport?.contains(event.target));
  };
  const onOver = (event: DragEvent) => {
    if (!overCanvas(event)) return;
    // Taken, so the browser does not open the file instead.
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = canEdit() ? "copy" : "none";
  };
  const onDrop = (event: DragEvent) => {
    if (!overCanvas(event)) return;
    event.preventDefault();
    if (!localPage) { void dropComputerPictures([...(event.dataTransfer?.files ?? [])], event.clientX, event.clientY); return; }
    void placeFiles([...(event.dataTransfer?.files ?? [])], { x: event.clientX, y: event.clientY }, false, "Drop pictures");
  };
  window.addEventListener("dragover", onOver);
  window.addEventListener("drop", onDrop);
  return () => {
    setImagePaste(null);
    setSvgPaste(null);
    window.removeEventListener("dragover", onOver);
    window.removeEventListener("drop", onDrop);
  };
}

type Rect = { left: number; top: number; right: number; bottom: number };
const overlap = (a: Rect, b: Rect): Rect => ({ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) });
const area = (rect: Rect) => Math.max(0, rect.right - rect.left) * Math.max(0, rect.bottom - rect.top);

/**
 * Where a pasted picture goes: the middle of what shows of the selected layer's frame, else of the frame that shows the
 * most in the canvas (Figma's frame in view); null when no frame shows.
 */
function pastePoint(): { x: number; y: number } | null {
  const view = canvasApi.getViewportElement()?.getBoundingClientRect();
  if (!view) return null;
  const frameId = studioStore.getState().selection?.frameId;
  const selected = frameId ? document.querySelector(`[data-studio-frame="${CSS.escape(frameId)}"]`) : null;
  const frames = selected ? [selected] : [...document.querySelectorAll('[data-studio-frame^="screen:"], [data-studio-frame^="overlay:"]')];
  let best: Rect | null = null;
  for (const frame of frames) {
    const shown = overlap(view, frame.getBoundingClientRect());
    if (area(shown) > (best ? area(best) : 0)) best = shown;
  }
  return best ? { x: (best.left + best.right) / 2, y: (best.top + best.bottom) / 2 } : null;
}

/**
 * ⌘V with pictures on the clipboard (a copied image, a screenshot) on a page you made: they go in the middle of the
 * selected frame or the frame in view. False when there is no picture to take (the caller pastes as before).
 */
export function pastePictures(files: readonly File[]): boolean {
  const pictures = files.filter((file) => file.type.startsWith("image/"));
  if (!pictures.length || !studioStore.getState().localPage) return false;
  const at = pastePoint();
  if (!at) { say("Paste pictures on a frame · F draws a frame"); return true; }
  void placeFiles(pictures, at, true, "Paste pictures");
  return true;
}

/**
 * ⌘V with SVG markup on the clipboard (Figma's Copy as SVG, an icon site's copy) on a page you made: its vector layers
 * go where pasted pictures go, as a file of it would. False on another page (the caller pastes as before).
 */
export function pasteSvgMarkup(markup: string): boolean {
  if (!studioStore.getState().localPage) return false;
  const at = pastePoint();
  if (!at) { say("Paste an SVG on a frame · F draws a frame"); return true; }
  const svg = svgVectors(markup);
  const name = "error" in svg ? "SVG" : svg.name;
  void placeFiles([new File([markup], `${name}.svg`, { type: "image/svg+xml" })], at, true, "Paste an SVG");
  return true;
}
