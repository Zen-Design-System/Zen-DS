import type { PathCommand, Point } from "../../../components/Shape/geometry";

/*
 * An SVG pasted or dropped on the canvas becomes vector layers, as Figma imports one (user 2026-12-03: "cho phép copy
 * hoặc kéo svg vào canvas", option "Vector chỉnh được"): a frame named after it, one Shape type="vector" per path, rect,
 * circle, ellipse, line, polyline or polygon. Pure, no runtime imports (svgModel.selftest.mjs; the canvas side is
 * draw/drawTool.ts placeSvgAt, the paste and drop in canvas/fileDrop.ts and edit/clipboard.ts).
 *
 * - Paths come out in Shape's grammar (absolute M / L / C / Q / Z): relative commands turn absolute, H / V become lines,
 *   S / T their full curves, arcs cubics. Every point is in the SVG's px: the root viewBox (preserveAspectRatio meet or
 *   none) and each transform applied.
 * - Paints follow SVG's cascade: presentation attributes, then `<style>` rules by tag or class, then `style`; fill,
 *   stroke and the rest inherit. Colours stay hex here; the canvas maps every one to the nearest Zen token
 *   (nearestPaint), however far: Shape takes tokens only, and the user chose this ("Vector chỉnh được": "SVG nhiều màu
 *   có thể lệch màu nhẹ").
 * - The text is untrusted (the clipboard, a drop): sanitizeSvg takes out what could run or fetch before it is read, and
 *   before a picture of it is stored (builder/assets/uploads.ts). The reader never puts the SVG in the page.
 * - Not kept, and said (`notes`): text, pictures, clip paths, masks, filters and opacity. A gradient paints its first
 *   stop. `<use>` draws its target.
 */

type Node = { name: string; attrs: Record<string, string>; children: Node[]; text: string };
type Matrix = [number, number, number, number, number, number];
type Rgb = [number, number, number];

/** A vector of the SVG: its outline in the SVG's px, its paints as hex (null: none). */
export type SvgVector = { name: string; commands: PathCommand[]; fill: string | null; stroke: string | null; strokeWidth: number; evenOdd: boolean };
/** The SVG as layers: its name and size (px) and its vectors in paint order; `notes` say what was left out. */
export type SvgImport = { name: string; width: number; height: number; vectors: SvgVector[]; notes: string[] };

/** The most vectors one SVG places (a bigger one goes as a picture). */
export const MAX_SVG_VECTORS = 300;

/**
 * SVG text with what could run or fetch taken out: `<script>`, `<foreignObject>` (HTML inside), animation elements (they
 * can set an href), `on…` handlers, `href` / `xlink:href` to anything but an id in the file (#…) or an inline picture
 * (data:image/png, jpeg, gif or webp), and any `javascript:` left. An encoded href ("&#106;avascript:") does not start
 * with # and goes too.
 */
export function sanitizeSvg(text: string): string {
  // Self-closing ones first, so a `<set/>` never spans to a later element's closing tag; then pairs, then strays.
  return text
    .replace(/<(?:script|foreignObject|set|animate\w*)\b[^>]*\/>/gi, "")
    .replace(/<(script|foreignObject|set|animate\w*)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<\/?(?:script|foreignObject|set|animate\w*)\b[^>]*>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s+((?:xlink:)?href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi, (whole, _name: string, dq?: string, sq?: string, bare?: string) => {
      const value = (dq ?? sq ?? bare ?? "").trim();
      return value.startsWith("#") || /^data:image\/(?:png|jpeg|gif|webp)[;,]/i.test(value) ? whole : "";
    })
    .replace(/javascript\s*:/gi, "");
}

/** Whether a file is an SVG (by its type, or its name when the system gave none). */
export const isSvgFile = (file: { type: string; name: string }) => file.type === "image/svg+xml" || (!file.type && /\.svg$/i.test(file.name));

/** Whether pasted text is SVG markup (a declaration, comments or a doctype may come first). */
export function isSvgMarkup(text: string | null | undefined): text is string {
  return typeof text === "string" && /^\s*(?:<\?xml[^>]*\?>\s*)?(?:<!--[\s\S]*?-->\s*)*(?:<!DOCTYPE[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(text) && /<\/svg\s*>\s*$/i.test(text);
}

/* ── XML ───────────────────────────────────────────────────────────────────────────────────────────────────────── */

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (value: string) => value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => (code[0] === "#" ? String.fromCodePoint(code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1))) : ENTITIES[code.toLowerCase()] ?? whole));
const local = (name: string) => name.replace(/^[^:]*:/, (prefix) => (prefix === "xlink:" || prefix === "xml:" ? prefix : ""));

/** The SVG's element tree (a small XML reader: elements, attributes and text; comments, CDATA and declarations taken care of). */
function parseXml(text: string): Node | null {
  const body = text
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\?[\s\S]*?\?>/g, "")
    .replace(/<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?\s*>/gi, "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, inner: string) => inner.replace(/</g, "&lt;").replace(/>/g, "&gt;"));
  const root: Node = { name: "#root", attrs: {}, children: [], text: "" };
  const stack: Node[] = [root];
  const tag = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g;
  let last = 0;
  for (let match = tag.exec(body); match; match = tag.exec(body)) {
    stack[stack.length - 1].text += decode(body.slice(last, match.index));
    last = tag.lastIndex;
    const name = local(match[2]);
    if (match[1]) {
      // A closing tag: back to its element (an unmatched one is ignored).
      const at = stack.map((node) => node.name).lastIndexOf(name);
      if (at > 0) stack.length = at;
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const attr of match[3].matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[local(attr[1])] = decode(attr[2] ?? attr[3] ?? attr[4] ?? "");
    const node: Node = { name, attrs, children: [], text: "" };
    stack[stack.length - 1].children.push(node);
    if (!match[4]) stack.push(node);
  }
  return root.children.find((node) => node.name === "svg") ?? null;
}

/* ── matrices ──────────────────────────────────────────────────────────────────────────────────────────────────── */

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m: Matrix, p: Point): Point => ({ x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] });
/** How much a matrix scales lengths (a stroke's width): the root of its area scale. */
const lengthScale = (m: Matrix) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
const numbers = (text: string | undefined) => (text?.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number);

/** An SVG `transform` list as one matrix (left to right, as SVG composes it). */
function parseTransform(text: string | undefined): Matrix {
  let out = IDENTITY;
  for (const [, kind, args] of (text ?? "").matchAll(/(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g)) {
    const n = numbers(args);
    let m: Matrix = IDENTITY;
    if (kind === "matrix" && n.length >= 6) m = [n[0], n[1], n[2], n[3], n[4], n[5]];
    else if (kind === "translate") m = [1, 0, 0, 1, n[0] ?? 0, n[1] ?? 0];
    else if (kind === "scale") m = [n[0] ?? 1, 0, 0, n[1] ?? n[0] ?? 1, 0, 0];
    else if (kind === "rotate") {
      const a = ((n[0] ?? 0) * Math.PI) / 180;
      const [cx, cy] = [n[1] ?? 0, n[2] ?? 0];
      m = multiply(multiply([1, 0, 0, 1, cx, cy], [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]), [1, 0, 0, 1, -cx, -cy]);
    } else if (kind === "skewX") m = [1, 0, Math.tan(((n[0] ?? 0) * Math.PI) / 180), 1, 0, 0];
    else if (kind === "skewY") m = [1, Math.tan(((n[0] ?? 0) * Math.PI) / 180), 0, 1, 0, 0];
    out = multiply(out, m);
  }
  return out;
}

/* ── path data ─────────────────────────────────────────────────────────────────────────────────────────────────── */

const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;

/** SVG path data in Shape's absolute M / L / C / Q / Z, or null when it does not read. */
export function absolutePath(d: string): PathCommand[] | null {
  let i = 0;
  const skip = () => { while (i < d.length && /[\s,]/.test(d[i])) i += 1; };
  const number = (): number | null => {
    skip();
    NUMBER.lastIndex = i;
    const match = NUMBER.exec(d);
    if (!match) return null;
    i = NUMBER.lastIndex;
    return Number(match[0]);
  };
  // An arc's flags are single digits, written with no space between them ("a1 1 0 011 1").
  const flag = (): number | null => {
    skip();
    if (d[i] !== "0" && d[i] !== "1") return null;
    i += 1;
    return d[i - 1] === "1" ? 1 : 0;
  };
  const out: PathCommand[] = [];
  let at: Point = { x: 0, y: 0 };
  let start: Point = { x: 0, y: 0 };
  let lastCubic: Point | null = null;
  let lastQuad: Point | null = null;
  let command = "";
  for (;;) {
    skip();
    if (i >= d.length) break;
    if (/[a-z]/i.test(d[i])) { command = d[i]; i += 1; }
    else if (!command || /z/i.test(command)) return null;
    const relative = command === command.toLowerCase();
    const base = relative ? at : { x: 0, y: 0 };
    const point = (): Point | null => {
      const x = number();
      const y = x === null ? null : number();
      return x === null || y === null ? null : { x: base.x + x, y: base.y + y };
    };
    const upper = command.toUpperCase();
    let cubic: Point | null = null;
    let quad: Point | null = null;
    if (upper === "Z") {
      out.push({ command: "Z", points: [] });
      at = start;
    } else if (upper === "M") {
      const p = point();
      if (!p) return null;
      out.push({ command: "M", points: [p] });
      at = start = p;
      // Pairs after a moveto are linetos.
      command = relative ? "l" : "L";
    } else if (upper === "L") {
      const p = point();
      if (!p) return null;
      out.push({ command: "L", points: [p] });
      at = p;
    } else if (upper === "H" || upper === "V") {
      const v = number();
      if (v === null) return null;
      const p = upper === "H" ? { x: (relative ? at.x : 0) + v, y: at.y } : { x: at.x, y: (relative ? at.y : 0) + v };
      out.push({ command: "L", points: [p] });
      at = p;
    } else if (upper === "C" || upper === "S") {
      const c1: Point | null = upper === "C" ? point() : lastCubic ? { x: 2 * at.x - lastCubic.x, y: 2 * at.y - lastCubic.y } : at;
      const c2: Point | null = c1 ? point() : null;
      const p: Point | null = c2 ? point() : null;
      if (!c1 || !c2 || !p) return null;
      out.push({ command: "C", points: [c1, c2, p] });
      cubic = c2;
      at = p;
    } else if (upper === "Q" || upper === "T") {
      const c: Point | null = upper === "Q" ? point() : lastQuad ? { x: 2 * at.x - lastQuad.x, y: 2 * at.y - lastQuad.y } : at;
      const p: Point | null = c ? point() : null;
      if (!c || !p) return null;
      out.push({ command: "Q", points: [c, p] });
      quad = c;
      at = p;
    } else if (upper === "A") {
      const rx = number();
      const ry = rx === null ? null : number();
      const rotation = ry === null ? null : number();
      const large = rotation === null ? null : flag();
      const sweep = large === null ? null : flag();
      const p = sweep === null ? null : point();
      if (rx === null || ry === null || rotation === null || large === null || sweep === null || !p) return null;
      out.push(...arcCubics(at, p, rx, ry, rotation, large === 1, sweep === 1));
      at = p;
    } else return null;
    lastCubic = cubic;
    lastQuad = quad;
  }
  return out.length && out[0].command === "M" ? out : null;
}

/** An elliptical arc as cubic curves, each at most a quarter turn (SVG 1.1 implementation notes F.6.5). */
function arcCubics(from: Point, to: Point, rxIn: number, ryIn: number, degrees: number, large: boolean, sweep: boolean): PathCommand[] {
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (!rx || !ry || (from.x === to.x && from.y === to.y)) return [{ command: "L", points: [to] }];
  const phi = (degrees * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (from.x - to.x) / 2;
  const dy = (from.y - to.y) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  // Radii too small for the two ends grow until the arc reaches.
  const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lambda > 1) { rx *= Math.sqrt(lambda); ry *= Math.sqrt(lambda); }
  const sign = large === sweep ? -1 : 1;
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const co = sign * Math.sqrt(Math.max(0, num / (rx * rx * y1 * y1 + ry * ry * x1 * x1)));
  const cx1 = (co * rx * y1) / ry;
  const cy1 = (-co * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (from.x + to.x) / 2;
  const cy = sin * cx1 + cos * cy1 + (from.y + to.y) / 2;
  const angle = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const theta = angle(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let delta = angle((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  else if (sweep && delta < 0) delta += 2 * Math.PI;
  const segments = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9));
  const step = delta / segments;
  const k = (4 / 3) * Math.tan(step / 4);
  const onEllipse = (t: number) => ({ x: cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin, y: cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos });
  const tangent = (t: number) => ({ x: -rx * Math.sin(t) * cos - ry * Math.cos(t) * sin, y: -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos });
  const out: PathCommand[] = [];
  for (let s = 0; s < segments; s++) {
    const t1 = theta + s * step;
    const t2 = t1 + step;
    const p1 = onEllipse(t1);
    const p2 = s === segments - 1 ? to : onEllipse(t2);
    const d1 = tangent(t1);
    const d2 = tangent(t2);
    out.push({ command: "C", points: [{ x: p1.x + k * d1.x, y: p1.y + k * d1.y }, { x: p2.x - k * d2.x, y: p2.y - k * d2.y }, p2] });
  }
  return out;
}

/* ── shapes as paths ───────────────────────────────────────────────────────────────────────────────────────────── */

const K = 0.5522847498;
const length = (value: string | undefined, fallback = 0) => { const n = numbers(value)[0]; return Number.isFinite(n) ? n : fallback; };

function ellipseCommands(cx: number, cy: number, rx: number, ry: number): PathCommand[] {
  const p = (x: number, y: number) => ({ x: cx + x, y: cy + y });
  return [
    { command: "M", points: [p(rx, 0)] },
    { command: "C", points: [p(rx, ry * K), p(rx * K, ry), p(0, ry)] },
    { command: "C", points: [p(-rx * K, ry), p(-rx, ry * K), p(-rx, 0)] },
    { command: "C", points: [p(-rx, -ry * K), p(-rx * K, -ry), p(0, -ry)] },
    { command: "C", points: [p(rx * K, -ry), p(rx, -ry * K), p(rx, 0)] },
    { command: "Z", points: [] },
  ];
}

function rectCommands(x: number, y: number, w: number, h: number, rxIn: number, ryIn: number): PathCommand[] {
  const rx = Math.min(Math.max(0, rxIn || ryIn), w / 2);
  const ry = Math.min(Math.max(0, ryIn || rxIn), h / 2);
  const p = (px: number, py: number) => ({ x: px, y: py });
  if (!rx || !ry) return [{ command: "M", points: [p(x, y)] }, { command: "L", points: [p(x + w, y)] }, { command: "L", points: [p(x + w, y + h)] }, { command: "L", points: [p(x, y + h)] }, { command: "Z", points: [] }];
  return [
    { command: "M", points: [p(x + rx, y)] },
    { command: "L", points: [p(x + w - rx, y)] },
    { command: "C", points: [p(x + w - rx + rx * K, y), p(x + w, y + ry - ry * K), p(x + w, y + ry)] },
    { command: "L", points: [p(x + w, y + h - ry)] },
    { command: "C", points: [p(x + w, y + h - ry + ry * K), p(x + w - rx + rx * K, y + h), p(x + w - rx, y + h)] },
    { command: "L", points: [p(x + rx, y + h)] },
    { command: "C", points: [p(x + rx - rx * K, y + h), p(x, y + h - ry + ry * K), p(x, y + h - ry)] },
    { command: "L", points: [p(x, y + ry)] },
    { command: "C", points: [p(x, y + ry - ry * K), p(x + rx - rx * K, y), p(x + rx, y)] },
    { command: "Z", points: [] },
  ];
}

/** A drawing element's outline in its own coordinates, or null (not a shape, or nothing to draw). */
function shapeCommands(node: Node): PathCommand[] | null {
  const a = node.attrs;
  switch (node.name) {
    case "path": return a.d ? absolutePath(a.d) : null;
    case "rect": {
      const w = length(a.width);
      const h = length(a.height);
      return w > 0 && h > 0 ? rectCommands(length(a.x), length(a.y), w, h, length(a.rx), length(a.ry)) : null;
    }
    case "circle": { const r = length(a.r); return r > 0 ? ellipseCommands(length(a.cx), length(a.cy), r, r) : null; }
    case "ellipse": {
      const rx = length(a.rx);
      const ry = length(a.ry);
      return rx > 0 && ry > 0 ? ellipseCommands(length(a.cx), length(a.cy), rx, ry) : null;
    }
    case "line": return [{ command: "M", points: [{ x: length(a.x1), y: length(a.y1) }] }, { command: "L", points: [{ x: length(a.x2), y: length(a.y2) }] }];
    case "polyline":
    case "polygon": {
      const n = numbers(a.points);
      if (n.length < 4) return null;
      const out: PathCommand[] = [];
      for (let k = 0; k + 1 < n.length; k += 2) out.push({ command: k ? "L" : "M", points: [{ x: n[k], y: n[k + 1] }] });
      if (node.name === "polygon") out.push({ command: "Z", points: [] });
      return out;
    }
    default: return null;
  }
}

/* ── paints ────────────────────────────────────────────────────────────────────────────────────────────────────── */

const NAMED: Record<string, string> = {
  black: "#000000", white: "#ffffff", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500",
  purple: "#800080", pink: "#ffc0cb", gray: "#808080", grey: "#808080", silver: "#c0c0c0", maroon: "#800000", navy: "#000080",
  teal: "#008080", olive: "#808000", lime: "#00ff00", aqua: "#00ffff", cyan: "#00ffff", fuchsia: "#ff00ff", magenta: "#ff00ff",
  brown: "#a52a2a", gold: "#ffd700", indigo: "#4b0082", violet: "#ee82ee", coral: "#ff7f50", crimson: "#dc143c",
  tomato: "#ff6347", salmon: "#fa8072", khaki: "#f0e68c", tan: "#d2b48c", beige: "#f5f5dc", ivory: "#fffff0",
  lightgray: "#d3d3d3", lightgrey: "#d3d3d3", darkgray: "#a9a9a9", darkgrey: "#a9a9a9", dimgray: "#696969",
  whitesmoke: "#f5f5f5", gainsboro: "#dcdcdc", skyblue: "#87ceeb", steelblue: "#4682b4", royalblue: "#4169e1",
  dodgerblue: "#1e90ff", darkblue: "#00008b", darkgreen: "#006400", darkred: "#8b0000", orangered: "#ff4500",
};
const hex2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");

/** A CSS colour as #rrggbb, or null (none, or not a colour this reads). */
export function colorHex(value: string | undefined): string | null {
  const text = value?.trim().toLowerCase();
  if (!text || text === "none" || text === "transparent") return null;
  if (NAMED[text]) return NAMED[text];
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])([0-9a-f])?$/.exec(text);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
  const long = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/.exec(text);
  if (long) return `#${long[1]}`;
  const rgb = /^rgba?\(([^)]*)\)$/.exec(text);
  if (rgb) {
    const parts = rgb[1].split(/[\s,/]+/).filter(Boolean).slice(0, 3);
    if (parts.length < 3) return null;
    return `#${parts.map((part) => hex2(part.endsWith("%") ? (parseFloat(part) * 255) / 100 : parseFloat(part))).join("")}`;
  }
  return null;
}

type Style = Record<string, string>;
const INHERITED = ["fill", "stroke", "stroke-width", "fill-rule", "color", "visibility", "fill-opacity", "stroke-opacity"];
const PAINT_PROPS = new Set([...INHERITED, "display", "opacity", "clip-path", "mask", "filter"]);

/** `style="a: b; c: d"` (or a rule's body) as properties. */
function declarations(text: string | undefined): Style {
  const out: Style = {};
  for (const part of (text ?? "").split(";")) {
    const at = part.indexOf(":");
    if (at > 0) out[part.slice(0, at).trim().toLowerCase()] = part.slice(at + 1).replace(/!important/i, "").trim();
  }
  return out;
}

type Rule = { tag: string | null; className: string | null; style: Style };
/** A `<style>` sheet's simple rules: a tag, a class or tag.class (other selectors are skipped). */
function sheetRules(css: string): Rule[] {
  const out: Rule[] = [];
  for (const [, selectors, body] of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const style = declarations(body);
    for (const selector of selectors.split(",").map((item) => item.trim())) {
      const match = /^([a-z][\w-]*)?(?:\.([\w-]+))?$/i.exec(selector);
      if (match && (match[1] || match[2])) out.push({ tag: match[1]?.toLowerCase() ?? null, className: match[2] ?? null, style });
    }
  }
  return out;
}

/* ── OKLab nearest colour ──────────────────────────────────────────────────────────────────────────────────────── */

const linear = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
function oklab([r8, g8, b8]: Rgb): Rgb {
  const [r, g, b] = [linear(r8), linear(g8), linear(b8)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export const rgbOf = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

/** The token whose colour is nearest `hex` (OKLab distance), from `palette` ([token, its rgb] as the canvas reads them). */
export function nearestPaint(hex: string, palette: ReadonlyArray<readonly [string, Rgb]>): string | null {
  const target = oklab(rgbOf(hex));
  let best: string | null = null;
  let bestDistance = Infinity;
  for (const [token, rgb] of palette) {
    const [l, a, b] = oklab(rgb);
    const distance = (l - target[0]) ** 2 + (a - target[1]) ** 2 + (b - target[2]) ** 2;
    if (distance < bestDistance) { best = token; bestDistance = distance; }
  }
  return best;
}

/* ── the import ────────────────────────────────────────────────────────────────────────────────────────────────── */

const NOT_KEPT: Record<string, string> = { text: "text", image: "pictures", foreignObject: "embedded HTML" };

/** The SVG's vectors (in its px) and size, or why it cannot be read. `fallbackName`: the file's name, for an SVG with no title. */
export function svgVectors(text: string, fallbackName = "SVG"): SvgImport | { error: string } {
  const clean = sanitizeSvg(text);
  const root = parseXml(clean);
  if (!root) return { error: "Not an SVG" };
  const notes = new Set<string>();
  if (clean !== text) notes.add("scripts, handlers and outside links removed");
  const byId = new Map<string, Node>();
  const rules: Rule[] = [];
  const index = (node: Node) => {
    if (node.attrs.id) byId.set(node.attrs.id, node);
    if (node.name === "style") rules.push(...sheetRules(node.text));
    node.children.forEach(index);
  };
  index(root);

  // The root's px size and its viewBox mapping (preserveAspectRatio: meet, centred; or none).
  const box = numbers(root.attrs.viewBox);
  const viewBox = box.length === 4 && box[2] > 0 && box[3] > 0 ? { x: box[0], y: box[1], width: box[2], height: box[3] } : null;
  const size = (value: string | undefined, fallback: number) => (!value || value.trim().endsWith("%") ? fallback : length(value, fallback) || fallback);
  const width = size(root.attrs.width, viewBox?.width ?? 300);
  const height = size(root.attrs.height, viewBox?.height ?? 150);
  let rootMatrix: Matrix = IDENTITY;
  if (viewBox) {
    const sx = width / viewBox.width;
    const sy = height / viewBox.height;
    if (/^\s*none\b/.test(root.attrs.preserveAspectRatio ?? "")) rootMatrix = [sx, 0, 0, sy, -viewBox.x * sx, -viewBox.y * sy];
    else {
      const s = Math.min(sx, sy);
      rootMatrix = [s, 0, 0, s, -viewBox.x * s + (width - viewBox.width * s) / 2, -viewBox.y * s + (height - viewBox.height * s) / 2];
    }
  }

  const styleOf = (node: Node, inherited: Style): Style => {
    const own: Style = {};
    for (const [key, value] of Object.entries(node.attrs)) if (PAINT_PROPS.has(key)) own[key] = value;
    const classes = (node.attrs.class ?? "").split(/\s+/).filter(Boolean);
    for (const rule of rules) if ((!rule.tag || rule.tag === node.name) && (!rule.className || classes.includes(rule.className))) Object.assign(own, rule.style);
    Object.assign(own, declarations(node.attrs.style));
    const out: Style = {};
    for (const key of INHERITED) if (inherited[key] !== undefined) out[key] = inherited[key];
    for (const [key, value] of Object.entries(own)) if (value !== "inherit") out[key] = value;
    return out;
  };
  const paint = (value: string | undefined, style: Style): string | null => {
    if (value === undefined) return null;
    const text = value.trim();
    if (text === "currentColor") return colorHex(style.color) ?? "#000000";
    const ref = /^url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/.exec(text);
    if (ref) {
      const target = byId.get(ref[1]);
      if (target && /gradient$/i.test(target.name)) {
        // A gradient paints its first stop (its href's stops when it has none of its own).
        let source: Node | undefined = target;
        for (let hop = 0; source && !source.children.some((child) => child.name === "stop") && hop < 4; hop += 1) source = byId.get((source.attrs.href ?? source.attrs["xlink:href"] ?? "").replace(/^#/, ""));
        const stop = source?.children.find((child) => child.name === "stop");
        notes.add("gradients took their first colour");
        return stop ? colorHex(declarations(stop.attrs.style)["stop-color"] ?? stop.attrs["stop-color"]) ?? "#000000" : null;
      }
      notes.add("patterns are not kept");
      return null;
    }
    return colorHex(text);
  };

  const vectors: SvgVector[] = [];
  const walk = (node: Node, matrix: Matrix, inherited: Style, depth: number) => {
    if (depth > 64 || node.name === "defs" || node.name === "style" || node.name === "title" || node.name === "desc" || node.name === "metadata") return;
    if (/^(clipPath|mask|pattern|symbol|marker|filter|linearGradient|radialGradient)$/.test(node.name)) return;
    if (NOT_KEPT[node.name]) { notes.add(`${NOT_KEPT[node.name]} not kept`); return; }
    const style = styleOf(node, inherited);
    if (style.display === "none" || style.visibility === "hidden") return;
    if (style["clip-path"] && style["clip-path"] !== "none") notes.add("clip paths not kept");
    if (style.mask && style.mask !== "none") notes.add("masks not kept");
    if (style.filter && style.filter !== "none") notes.add("filters not kept");
    if ((style.opacity && Number(style.opacity) < 1) || Number(style["fill-opacity"] ?? 1) < 1 || Number(style["stroke-opacity"] ?? 1) < 1) notes.add("opacity not kept");
    let own = multiply(matrix, parseTransform(node.attrs.transform));
    if (node.name === "use") {
      const target = byId.get((node.attrs.href ?? node.attrs["xlink:href"] ?? "").replace(/^#/, ""));
      if (!target || target === node) return;
      own = multiply(own, [1, 0, 0, 1, length(node.attrs.x), length(node.attrs.y)]);
      const drawn = target.name === "symbol" ? { ...target, name: "g" } : target;
      walk(drawn, own, style, depth + 1);
      return;
    }
    if (node.name === "svg" && depth > 0) own = multiply(own, [1, 0, 0, 1, length(node.attrs.x), length(node.attrs.y)]);
    if (node.name === "g" || node.name === "svg" || node.name === "a" || node.name === "switch") {
      for (const child of node.children) walk(child, own, style, depth + 1);
      return;
    }
    const commands = shapeCommands(node);
    if (!commands || commands.filter((entry) => entry.command !== "M" && entry.command !== "Z").length === 0) return;
    const line = node.name === "line";
    const fill = line ? null : paint(style.fill ?? "#000000", style);
    const stroke = paint(style.stroke, style);
    if (!fill && !stroke) return;
    vectors.push({
      name: node.attrs.id || "Vector",
      commands: commands.map((entry) => ({ command: entry.command, points: entry.points.map((p) => apply(own, p)) })),
      fill,
      stroke,
      strokeWidth: stroke ? Math.round(length(style["stroke-width"], 1) * lengthScale(own) * 100) / 100 : 0,
      evenOdd: style["fill-rule"] === "evenodd",
    });
  };
  walk(root, rootMatrix, { color: "#000000" }, 0);
  if (!vectors.length) return { error: "Nothing to draw in this SVG" };
  const title = root.children.find((child) => child.name === "title")?.text.trim();
  return { name: title || fallbackName, width: Math.round(width * 100) / 100, height: Math.round(height * 100) / 100, vectors, notes: [...notes] };
}

/** Every point scaled about the origin (an SVG placed smaller than its own size). */
export function scaleVector(vector: SvgVector, scale: number): SvgVector {
  if (scale === 1) return vector;
  return { ...vector, commands: vector.commands.map((entry) => ({ command: entry.command, points: entry.points.map((p) => ({ x: p.x * scale, y: p.y * scale })) })), strokeWidth: Math.round(vector.strokeWidth * scale * 100) / 100 };
}

/* ── code ──────────────────────────────────────────────────────────────────────────────────────────────────────── */

const quoted = (value: string) => value.replace(/["{}<>]/g, "").trim() || "Vector";

/**
 * One vector layer of the frame, at its box (`layer`: penModel vectorLayer) with `d` from that box's top-left. Fill and
 * stroke are always written: a vector's own defaults (no fill, a Neutral stroke) are not the SVG's.
 */
export function svgVectorCode(name: string, layer: { x: number; y: number; width: number; height: number; viewBox: string }, d: string, paint: { fill: string; stroke: string; strokeWeight: number; evenOdd: boolean }): string {
  return `<Shape ${[
    'type="vector"', `data-name="${quoted(name)}"`, 'position="absolute"', `insetLeft={${layer.x}}`, `insetTop={${layer.y}}`, `width={${layer.width}}`, `height={${layer.height}}`,
    `d="${d}"`, `viewBox="${layer.viewBox}"`, `fill="${paint.fill}"`, `stroke="${paint.stroke}"`,
    ...(paint.stroke !== "none" ? [`strokeWeight={${paint.strokeWeight}}`] : []), ...(paint.evenOdd ? ['fillRule="evenodd"'] : []),
  ].join(" ")} />`;
}

/** The frame holding the vectors (Figma's frame named after the SVG, no fill): at its X / Y in a free frame, else in the flow. */
export function svgFrameCode(name: string, width: number, height: number, layers: readonly string[], placement: { mode: "free"; x: number; y: number } | { mode: "flow" }): string {
  const placed = placement.mode === "free" ? ['position="absolute"', `insetLeft={${placement.x}}`, `insetTop={${placement.y}}`] : [];
  return `<Box ${[`data-name="${quoted(name)}"`, ...placed, `width={${Math.max(1, Math.round(width))}}`, `height={${Math.max(1, Math.round(height))}}`].join(" ")}>\n${layers.join("\n")}\n</Box>`;
}
