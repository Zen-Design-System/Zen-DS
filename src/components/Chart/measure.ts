/*
 * The chart family's measuring (DOM only, no framework; the web core): placing a floating Tooltip inside its chart, the
 * round charts' beside column that wraps under the ring, and a stretched Chart Card's free height. React's chartCore.tsx
 * and Chart.tsx and the Vue port call the same functions, so both draw the same `--zen-chart-shift`, `data-wrapped` and
 * `--zen-chart-grow`. Nothing here touches the DOM until it is called.
 */

/** The mounted floating Tooltips and their charts; one observer watches them all, and every placing reads first, then
 *  writes (tipPlacer). */
const tipCharts = new Map<HTMLElement, HTMLElement>();
let tipObserver: ResizeObserver | null = null;
let tipsWaiting = new Set<HTMLElement>();

/** Places `tips`: every rectangle is read before any shift is written, so a page of charts pays one layout, not one per
 *  Tooltip (writing 0 then reading, per Tooltip, was 5.6 s of the Chart board's load, 2026-10-25). The shift moves the
 *  Tooltip 1:1 (translateX in chart.css), so its unshifted place is its place now minus the shift it has. */
function placeTips(tips: Iterable<HTMLElement>) {
  const moves: [HTMLElement, string][] = [];
  for (const tip of tips) {
    const box = tipCharts.get(tip);
    if (!box || !tip.isConnected) continue;
    const t = tip.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const scale = (tip.offsetWidth ? t.width / tip.offsetWidth : 1) || 1;
    const had = parseFloat(tip.style.getPropertyValue("--zen-chart-shift")) || 0;
    const left = t.left - had * scale;
    const right = t.right - had * scale;
    const shift = t.width >= b.width ? b.left - left : left < b.left ? b.left - left : right > b.right ? b.right - right : 0;
    const next = shift / scale;
    if (Math.abs(next - had) > 0.01) moves.push([tip, `${next}px`]);
  }
  for (const [tip, value] of moves) tip.style.setProperty("--zen-chart-shift", value);
}

/** Ref for a floating Tooltip centred on its item (Figma: the Tooltip CENTER on the active sector's rule, the active
 *  cell). It moves off that centre only by what it would cross the chart's edge, as `--zen-chart-shift` in CSS px (the
 *  screen overflow divided by the chart's scale, so a zoomed Studio frame shifts it right too); it is placed once the
 *  commit is done (with every Tooltip of that commit) and again when the chart or the Tooltip resizes. Returns the
 *  cleanup (React 19 calls a ref's returned function on unmount; Vue's port keeps it until its ref is called with null). */
export const placeTip = (tip: HTMLElement | null) => {
  const box = tip?.closest<HTMLElement>(".zen-chart");
  if (!tip || !box) return;
  tipCharts.set(tip, box);
  if (!tipsWaiting.size) {
    queueMicrotask(() => {
      const waiting = tipsWaiting;
      tipsWaiting = new Set();
      placeTips(waiting);
    });
  }
  tipsWaiting.add(tip);
  if (typeof ResizeObserver === "undefined") return () => { tipCharts.delete(tip); };
  tipObserver ??= new ResizeObserver((entries) => {
    const tips = new Set<HTMLElement>();
    for (const { target } of entries) {
      if (tipCharts.has(target as HTMLElement)) tips.add(target as HTMLElement);
      else for (const [each, chart] of tipCharts) if (chart === target) tips.add(each);
    }
    placeTips(tips);
  });
  tipObserver.observe(box);
  tipObserver.observe(tip);
  return () => {
    tipCharts.delete(tip);
    tipObserver?.unobserve(tip);
    // A chart holds one Tooltip at a time, but another may already have taken this chart over.
    if (![...tipCharts.values()].includes(box)) tipObserver?.unobserve(box);
    if (!tipCharts.size) { tipObserver?.disconnect(); tipObserver = null; }
  };
};

/**
 * A round chart's legend (or total column) beside the ring: reports true once the box is too narrow and the flex row has
 * put it under or over the ring, so chart.css turns that column into a centred row that wraps (Figma auto layout Wrap)
 * instead of a tall list beside nothing. It is always decided in the beside layout (the wrapped look taken off while it
 * reads): in a box as wide as its content (a max-content cell, Zen Studio's Main component) the wrapped row widens the
 * box, and an answer read there flipped back on the next pass, about three times a second (2026-10-25). Measures now
 * and on every resize of the block; returns the cleanup. Without ResizeObserver it reports false once.
 */
export function watchBesideWrapped(node: HTMLElement, report: (wrapped: boolean) => void) {
  if (typeof ResizeObserver === "undefined") { report(false); return () => undefined; }
  const measure = () => {
    const ring = node.querySelector(":scope > .zen-chart--round");
    const beside = Array.from(node.children).find((child) => child !== ring);
    if (!ring || !beside) return;
    const shown = node.getAttribute("data-wrapped");
    if (shown !== null) node.removeAttribute("data-wrapped");
    const a = ring.getBoundingClientRect();
    const b = beside.getBoundingClientRect();
    if (shown !== null) node.setAttribute("data-wrapped", shown);
    report(b.top >= a.bottom - 1 || b.bottom <= a.top + 1);
  };
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(node);
  return () => observer.disconnect();
}

/** An element's border-box height in layout px: as precise as the layout (offsetHeight rounds) and unscaled by any
 *  transform around it (getBoundingClientRect is not). */
function layoutHeight(element: HTMLElement) {
  const style = getComputedStyle(element);
  const height = Number.parseFloat(style.height);
  if (!Number.isFinite(height)) return element.offsetHeight;
  if (style.boxSizing === "border-box") return height;
  return height + (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0) + (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
}

/**
 * The ChartCard bodies on the page and the one observer that watches them and their children (a Chart Card stretched by
 * its grid row gives the free height under its content to the chart as `--zen-chart-grow`; Figma's cards hug, so this is
 * code's call; the user 2026-10-16: "scale the chart"). A change to any of them measures them all: every grow off, every
 * height read, every grow written, one layout.
 *
 * Every card on the page is measured together, with every grow off: measured alone with the other cards still grown, two
 * cards of a row held each other up, so a card that was briefly taller (a range switch, a late font) left its row that
 * much taller for good; and the page paid one layout per card. Measured in layout px (layoutHeight): inside a scaled
 * preview (Zen Studio's canvas) getBoundingClientRect is the zoom times larger, and mixed with the CSS gap the grow came
 * out the zoom times too small, or, above 100 %, fed itself (80 M px at 240 %, 2026-10-25).
 *
 * A card's body calls `add` once mounted (when ResizeObserver exists), `sync` after every render of the card (a range
 * switch, a metric or an EmptyState may come and go) and `remove` when it unmounts.
 */
export const growCards = (() => {
  const children = new Map<HTMLElement, Set<Element>>();
  let observer: ResizeObserver | null = null;
  const measure = () => {
    const bodies = Array.from(children.keys()).filter((node) => node.isConnected);
    for (const node of bodies) node.style.setProperty("--zen-chart-grow", "0px");
    const frees = bodies.map((node) => {
      const items = Array.from(node.children) as HTMLElement[];
      if (items.length < 2) return 0;
      const gap = parseFloat(getComputedStyle(node).rowGap) || 0;
      const natural = items.reduce((sum, item) => sum + layoutHeight(item), 0) + gap * (items.length - 1);
      return Math.floor(layoutHeight(node) - natural);
    });
    bodies.forEach((node, index) => { if (frees[index] > 0) node.style.setProperty("--zen-chart-grow", `${frees[index]}px`); });
  };
  // Cards that mount measure once the commit is done, before the first paint (one layout for all of them). A change
  // after that measures on the next frame: measured inside the observer's callback, a change to a card's child (a
  // header, the chart) resized the bodies above it, which the observer can no longer report that frame ("ResizeObserver
  // loop completed with undelivered notifications").
  let mountQueued = false;
  let frame = 0;
  const measureAfterCommit = () => {
    if (mountQueued) return;
    mountQueued = true;
    queueMicrotask(() => { mountQueued = false; measure(); });
  };
  const measureNextFrame = () => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; measure(); });
  };
  /** Observes the card's new children once (observing one again would report it again) and lets go of the gone. Border
   *  boxes: a padding change (a density mode, the metric's top padding) moves the free height too. */
  const sync = (node: HTMLElement) => {
    const watched = children.get(node);
    if (!watched || !observer) return;
    const now = new Set<Element>(Array.from(node.children));
    for (const child of watched) if (!now.has(child)) { observer.unobserve(child); watched.delete(child); }
    for (const child of now) if (!watched.has(child)) { observer.observe(child, { box: "border-box" }); watched.add(child); }
  };
  const add = (node: HTMLElement) => {
    observer ??= new ResizeObserver(measureNextFrame);
    children.set(node, new Set());
    observer.observe(node, { box: "border-box" });
    sync(node);
    measureAfterCommit();
  };
  const remove = (node: HTMLElement) => {
    const watched = children.get(node);
    if (!watched || !observer) return;
    for (const child of watched) observer.unobserve(child);
    observer.unobserve(node);
    children.delete(node);
    if (!children.size) {
      observer.disconnect();
      observer = null;
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
  return { add, sync, remove };
})();
