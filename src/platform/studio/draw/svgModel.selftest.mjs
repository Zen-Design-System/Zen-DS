#!/usr/bin/env node
// Self-test of ./svgModel.ts (imported directly: Node strips the types): an SVG pasted or dropped on the canvas as vector
// layers (user 2026-12-03, "Vector chỉnh được"). Run: node src/platform/studio/draw/svgModel.selftest.mjs
import { parseVectorPath, vectorBounds, vectorPathData } from "../../../components/Shape/geometry.ts";
import { vectorLayer } from "./penModel.ts";
import { absolutePath, colorHex, isSvgFile, isSvgMarkup, nearestPaint, sanitizeSvg, scaleVector, svgFrameCode, svgVectorCode, svgVectors } from "./svgModel.ts";

const failures = [];
let passed = 0;
const check = (label, actual, expected) => {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) passed += 1;
  else failures.push(`${label}\n    expected ${e}\n    actual   ${a}`);
};
const r = (n) => Math.round(n * 1000) / 1000;
const flat = (commands) => (commands ?? []).map((entry) => `${entry.command}${entry.points.map((p) => `${r(p.x)},${r(p.y)}`).join(" ")}`).join(" ");
const svg = (body, attrs = 'viewBox="0 0 24 24" width="24" height="24"') => `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${body}</svg>`;

// Markup or not.
check("svg markup", isSvgMarkup(svg('<path d="M0 0h1v1z"/>')), true);
check("an XML declaration and a comment first", isSvgMarkup(`<?xml version="1.0"?>\n<!-- Icon -->\n${svg("")}`), true);
check("Studio layer code is not SVG", isSvgMarkup('<Shape type="vector" />'), false);
check("plain text is not SVG", isSvgMarkup("hello <svg>"), false);

// Path data in Shape's grammar.
check("H / V / Z", flat(absolutePath("M10 10 h5 v5 z")), "M10,10 L15,10 L15,15 Z");
check("relative pairs after m are linetos", flat(absolutePath("m1 1 l2 0 2 2")), "M1,1 L3,1 L5,3");
check("S reflects the last control", flat(absolutePath("M0 0 C1 1 2 2 3 3 S5 5 6 6")), "M0,0 C1,1 2,2 3,3 C4,4 5,5 6,6");
check("T reflects the last quad control", flat(absolutePath("M0 0 Q1 1 2 0 T4 0")), "M0,0 Q1,1 2,0 Q3,-1 4,0");
const arc = absolutePath("M0 0 A10 10 0 0 1 20 0");
check("an arc becomes quarter-turn cubics", [arc?.length, arc?.slice(1).every((entry) => entry.command === "C")], [3, true]);
check("… through the top of the circle (sweep 1, y down)", [r(arc?.[1].points[2].x), r(arc?.[1].points[2].y)], [10, -10]);
check("… ending at its end point", flat(arc?.slice(-1)).split(" ").pop(), "20,0");
check("compact arc flags (a5 5 0 016 0)", flat(absolutePath("M0 0a5 5 0 016 0")).split(" ").pop(), "6,0");
check("a zero radius arc is a line", flat(absolutePath("M0 0 A0 5 0 0 1 4 0")), "M0,0 L4,0");
check("numbers run together (1.5.5, -1-2)", flat(absolutePath("M1.5.5L-1-2")), "M1.5,0.5 L-1,-2");
check("unreadable data", [absolutePath("M0 0 L"), absolutePath("L1 1"), absolutePath("M0 0 X1 1")], [null, null, null]);

// Colours.
check("colours", ["#abc", "#AABBCC", "#aabbcc80", "rgb(255, 0, 0)", "rgba(0,128,0,0.5)", "rgb(100%, 0%, 0%)", "red", "none", "transparent", "url(#x)"].map(colorHex), ["#aabbcc", "#aabbcc", "#aabbcc", "#ff0000", "#008000", "#ff0000", "#ff0000", null, null, null]);
const palette = [["black", [17, 17, 17]], ["white", [255, 255, 255]], ["blue", [10, 115, 255]], ["red", [229, 83, 46]]];
check("nearest token", ["#1F6FEB", "#000000", "#FAFAFA", "#E5532E"].map((hex) => nearestPaint(colorHex(hex), palette)), ["blue", "black", "white", "red"]);

// The import.
const icon = svgVectors(svg('<path d="M2 2h20v20H2z" fill="#1F6FEB"/>'), "logo");
check("an icon: name, size, one vector", [icon.name, icon.width, icon.height, icon.vectors?.length], ["logo", 24, 24, 1]);
check("… its outline and fill", [flat(icon.vectors?.[0].commands), icon.vectors?.[0].fill, icon.vectors?.[0].stroke], ["M2,2 L22,2 L22,22 L2,22 Z", "#1f6feb", null]);
const doubled = svgVectors(svg('<path d="M1 1h2" stroke="#000" stroke-width="2" fill="none"/>', 'viewBox="0 0 24 24" width="48" height="48"'));
check("the viewBox maps to the px size (strokes too)", [flat(doubled.vectors?.[0].commands), doubled.vectors?.[0].strokeWidth, doubled.vectors?.[0].fill], ["M2,2 L6,2", 4, null]);
const meet = svgVectors(svg('<rect width="10" height="10"/>', 'viewBox="0 0 10 10" width="40" height="20"'));
check("preserveAspectRatio meet: scaled to fit (×2) and centred", flat(meet.vectors?.[0].commands), "M10,0 L30,0 L30,20 L10,20 Z");
const moved = svgVectors(svg('<g transform="translate(10,5) scale(2)"><rect x="1" y="1" width="2" height="2"/></g>'));
check("group transforms", flat(moved.vectors?.[0].commands), "M12,7 L16,7 L16,11 L12,11 Z");
const rotated = svgVectors(svg('<rect width="2" height="2" transform="rotate(90 1 1)"/>'));
check("rotate about a point", flat(rotated.vectors?.[0].commands), "M2,0 L2,2 L0,2 L0,0 Z");
check("a rounded rect has four corner curves", svgVectors(svg('<rect width="10" height="10" rx="2"/>')).vectors?.[0].commands.filter((entry) => entry.command === "C").length, 4);
check("a circle is four cubics", svgVectors(svg('<circle cx="12" cy="12" r="10"/>')).vectors?.[0].commands.filter((entry) => entry.command === "C").length, 4);
check("line, polyline, polygon", ["<line x1=\"0\" y1=\"0\" x2=\"4\" y2=\"4\" stroke=\"#000\"/>", "<polyline points=\"0,0 4,0 4,4\" fill=\"none\" stroke=\"#000\"/>", "<polygon points=\"0,0 4,0 4,4\"/>"].map((body) => flat(svgVectors(svg(body)).vectors?.[0].commands)), ["M0,0 L4,4", "M0,0 L4,0 L4,4", "M0,0 L4,0 L4,4 Z"]);
const painted = svgVectors(svg('<style>.a{fill:#ff0000}</style><g fill="#00ff00"><path d="M0 0h1v1z"/><path class="a" d="M0 0h1v1z"/><path class="a" style="fill: #0000ff" d="M0 0h1v1z"/></g>'));
check("fills inherit, then classes, then style", painted.vectors?.map((vector) => vector.fill), ["#00ff00", "#ff0000", "#0000ff"]);
check("currentColor takes color", svgVectors(svg('<path d="M0 0h1v1z" fill="currentColor"/>', 'viewBox="0 0 24 24" color="#123456"')).vectors?.[0].fill, "#123456");
check("an unpainted shape fills black", svgVectors(svg('<path d="M0 0h1v1z"/>')).vectors?.[0].fill, "#000000");
const graded = svgVectors(svg('<defs><linearGradient id="g"><stop offset="0" stop-color="#ff8800"/><stop offset="1" stop-color="#000"/></linearGradient></defs><rect width="4" height="4" fill="url(#g)"/>'));
check("a gradient paints its first stop, and says so", [graded.vectors?.[0].fill, graded.notes], ["#ff8800", ["gradients took their first colour"]]);
const used = svgVectors(svg('<defs><path id="p" d="M0 0h2v2z"/></defs><use href="#p" x="5" y="0"/><use xlink:href="#p" y="3"/>'));
check("use draws its target where it says", used.vectors?.map((vector) => flat(vector.commands)), ["M5,0 L7,0 L7,2 Z", "M0,3 L2,3 L2,5 Z"]);
check("hidden and display:none are skipped", svgVectors(svg('<path d="M0 0h1v1z" display="none"/><path style="visibility:hidden" d="M0 0h1v1z"/><path d="M0 0h1v1z"/>')).vectors?.length, 1);
const texty = svgVectors(svg('<text x="0" y="10">Hi</text><path d="M0 0h1v1z"/>'));
check("text is left out and said", [texty.vectors?.length, texty.notes], [1, ["text not kept"]]);
check("only text: nothing to draw", svgVectors(svg('<text>Hi</text>')), { error: "Nothing to draw in this SVG" });
check("not an SVG", svgVectors("<html></html>"), { error: "Not an SVG" });
check("the title names it", svgVectors(svg('<title>Brand mark</title><path d="M0 0h1v1z"/>'), "file").name, "Brand mark");
check("an id names the layer", svgVectors(svg('<path id="leaf" d="M0 0h1v1z"/>')).vectors?.[0].name, "leaf");
check("no size, no viewBox: 300 × 150", (({ width, height }) => [width, height])(svgVectors('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1v1z"/></svg>')), [300, 150]);
check("half the size", (({ commands, strokeWidth }) => [flat(commands), strokeWidth])(scaleVector({ name: "V", commands: absolutePath("M2 2 L4 4"), fill: null, stroke: "#000000", strokeWidth: 2, evenOdd: false }, 0.5)), ["M1,1 L2,2", 1]);

// Transforms and viewBoxes off the origin (Giám sát 2026-12-03).
check("a viewBox off the origin", flat(svgVectors(svg('<rect x="10" y="10" width="10" height="10"/>', 'viewBox="10 10 20 20" width="40" height="40"')).vectors?.[0].commands), "M0,0 L20,0 L20,20 L0,20 Z");
check("matrix() inside translate()", flat(svgVectors(svg('<g transform="translate(5 5)"><path transform="matrix(2 0 0 2 1 1)" d="M0 0 L1 0"/></g>')).vectors?.[0].commands), "M6,6 L8,6");
check("skewX(45)", flat(svgVectors(svg('<path transform="skewX(45)" d="M0 0 L0 2" stroke="#000"/>')).vectors?.[0].commands), "M0,0 L2,2");
check("a nested svg at x / y", flat(svgVectors(svg('<svg x="3" y="4"><rect width="1" height="1"/></svg>')).vectors?.[0].commands), "M3,4 L4,4 L4,5 L3,5 Z");
check("transforms on a stroke scale its width", svgVectors(svg('<path transform="scale(3)" d="M0 0 L1 0" stroke="#000" stroke-width="2"/>')).vectors?.[0].strokeWidth, 6);

// Untrusted text (the clipboard, a drop): what could run or fetch is taken out first (Giám sát 2026-12-03).
const hostile = svg([
  '<script>alert(1)</script><script src="https://evil.example/x.js"/>',
  '<foreignObject width="10" height="10"><iframe src="https://evil.example"></iframe></foreignObject>',
  '<set attributeName="href" to="javascript:alert(3)"/><animate attributeName="x" from="0" to="1"><set/></animate>',
  '<defs><path id="p" d="M0 0h2v2z"/></defs>',
  '<use href="#p" onclick="alert(4)"/><use href="https://evil.example/sprite.svg#a"/><use xlink:href="javascript:alert(5)"/>',
  '<a href="&#106;avascript:alert(6)"><rect width="1" height="1" onload="alert(7)" fill="#000000" style="filter: url(javascript:alert(8))"/></a>',
  '<image href="data:image/png;base64,AAAA" width="1" height="1"/><image href="data:image/svg+xml;base64,PHN2Zz4=" width="1" height="1"/>',
].join(""));
const cleaned = sanitizeSvg(hostile);
check("nothing that runs or fetches is left", ["<script", "foreignObject", "<iframe", "<set", "<animate", "onclick", "onload", "javascript", "evil.example", "image/svg+xml"].filter((bad) => cleaned.toLowerCase().includes(bad.toLowerCase())), []);
check("… ids and inline pictures stay", [cleaned.includes('href="#p"'), cleaned.includes("data:image/png;base64,AAAA")], [true, true]);
const safe = svgVectors(hostile);
check("a hostile SVG still gives its shapes, and says what was removed", [safe.vectors?.map((vector) => flat(vector.commands)), safe.notes.includes("scripts, handlers and outside links removed")], [["M0,0 L2,0 L2,2 Z", "M0,0 L1,0 L1,1 L0,1 Z"], true]);
check("a clean SVG says nothing was removed", svgVectors(svg('<path d="M0 0h1v1z"/>')).notes, []);
check("SVG files by type, or by name with no type", [isSvgFile({ type: "image/svg+xml", name: "a" }), isSvgFile({ type: "", name: "logo.SVG" }), isSvgFile({ type: "image/png", name: "a.svg" })], [true, true, false]);

// The layers' code: Shape reads every path back.
const layers = icon.vectors.map((vector) => {
  const layer = vectorLayer(vector.commands, vectorBounds(vector.commands));
  return svgVectorCode(vector.name, layer, vectorPathData(layer.commands), { fill: "accent-solid", stroke: "none", strokeWeight: 0, evenOdd: false });
});
check("a vector layer", layers[0], '<Shape type="vector" data-name="Vector" position="absolute" insetLeft={2} insetTop={2} width={20} height={20} d="M 0 0 L 20 0 L 20 20 L 0 20 Z" viewBox="0 0 20 20" fill="accent-solid" stroke="none" />');
check("its d reads back", Boolean(parseVectorPath(/d="([^"]*)"/.exec(layers[0])[1])), true);
check("a stroked, even-odd layer", svgVectorCode('A "quoted" {name}', { x: 0, y: 0, width: 4, height: 4, viewBox: "0 0 4 4" }, "M 0 0 L 4 4", { fill: "none", stroke: "neutral-solid", strokeWeight: 1.5, evenOdd: true }).replace(/^.*data-name="([^"]*)".*(stroke=.*)$/, "$1 | $2"), 'A quoted name | stroke="neutral-solid" strokeWeight={1.5} fillRule="evenodd" />');
check("the frame in a free frame", svgFrameCode("logo", 24, 24, layers, { mode: "free", x: 10, y: 20 }).split("\n")[0], '<Box data-name="logo" position="absolute" insetLeft={10} insetTop={20} width={24} height={24}>');
check("the frame in the flow", svgFrameCode("logo", 23.6, 24, [], { mode: "flow" }).split("\n")[0], '<Box data-name="logo" width={24} height={24}>');

if (failures.length) {
  console.error(`✗ svgModel selftest: ${failures.length} failed, ${passed} passed\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log(`✓ svgModel selftest: ${passed} checks pass.`);
