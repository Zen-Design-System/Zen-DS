// A Zen Studio project's theme (user, 2026-10-17: "tạo dự án như Figma … set theme cho Dự án … không đè vào codebase
// hiện tại mà chỉ sinh thêm 1 mode riêng cho dự án đó"). A project keeps its settings in
// `.zen-studio/projects/<id>/project.json`; this module turns them into ONE extra mode of the Base Colors (Project)
// collection — `[data-brand="p-<id>"]` — and picks the project's other modes from the ones Zen ships. Nothing in
// tokens/source or src/styles/tokens.css changes.
//
//   defaultProjectTheme()            the Zen look (Zen + Gray, Brand-S1, Compact, Rounded, Dashboard)
//   normalizeProject(input)          { project, errors }: a project.json made safe (unknown values → defaults)
//   PROJECT_LOCALES                  the languages a project's pages can be in (its `locale`, en-US by default)
//   projectBrand(id, key?)           "p-<id>": the project's data-brand value; "p-<id>--<key>" one of its other brands
//   projectBrands(project)           its brands in order (its theme's first), each { key, name, brand }
//   brandTheme(project, key?)        the theme a brand draws: the project's, with that brand's colours
//   projectPalettes(theme)           the Primary / Neutral ramps (12 solid + 12 alpha, Light and Dark) and On-Brand
//   projectThemeCss(id, theme)       the mode as CSS (what theme.css holds and Studio injects)
//   projectCss(project)              every brand's mode as CSS
//   projectModes(theme)              the ZenProvider modes a project's frames render in
//
// Brands (user, 2026-12-08: "cho phép đổi mode thêm brand cho dự án"): a project may hold more modes of Base Colors
// (Project), each its own colours (Primary, Neutral, status, chart: BRAND_FIELDS) over the project's other settings.
// `brand` is the one its pages show; a Screen picks another with modes={{ brand }}.
//
// Primary and Neutral either alias a shipped ramp (Zen, Indigo … exactly as the Zen mode aliases Zen and Gray, so high
// contrast still applies) or are a custom colour: then the Zen Figma plugin's own generator (zen-ramp.generated.mjs)
// makes the ramp, so Figma would get the same 48 values. Corner radius, component theme and size, typography and
// emphasis are the shipped modes (user, 2026-10-17: the four radius modes, no custom scale): no new token values.
// Typography is the exception (user, 2026-11-06: "vẫn không cho đổi typo như trong plugin"): `theme.type` picks a font
// per role and, optionally, a type scale (base size × ratio) — the Zen Figma plugin's Typeface and Type Scale tabs,
// with the plugin's own formula, so Figma would get the same sizes. A project may also bring its own font files
// (user, 2026-11-10: "làm upload font riêng từng project"): `theme.type.uploads`, written as @font-face rules.
import typographyConfiguration from "../../tokens/source/figma/typography-configuration.json" with { type: "json" };
import { calculateOnBrandColor, calculateOnBrandStateColor, apcaContrast, generateExpectedPalette, hexToOklch, oklchToHex } from "./zen-ramp.generated.mjs";

export const PROJECT_ID = /^[a-z0-9][a-z0-9-]{0,47}$/;
export const PROJECT_FORMAT = 1;

/** The shipped ramps (Global Colors), Light step 9 = the colour the plugin generates each ramp from. Zen first. */
export const RAMPS = {
  Zen: "#F755C9", Tomato: "#E5532E", Crimson: "#E94E75", Pink: "#E854B2", Plum: "#BB4ABF", Purple: "#9141C3",
  Violet: "#7755E7", Indigo: "#4752F0", Blue: "#0F73FF", Cyan: "#12A2CE", Sky: "#4DCFEF", Teal: "#02B19C",
  Mint: "#40E7AD", Grass: "#3A9C4C", Yellow: "#FFBA1A", Golden: "#C99A2C", Orange: "#E37A02", Bronze: "#D76F37",
  Brown: "#9F6838", Gray: "#8D8D8D",
};
/** Ramps a Primary can alias (Gray is the neutral ramp). */
export const PRIMARY_RAMPS = Object.keys(RAMPS).filter((name) => name !== "Gray");

/** Support families (Color/Background/Support/<family>/…) a chart sector can take, as their CSS name. Brand and
 *  Neutral follow the project's Primary and Neutral; Red is Tomato, Green is Grass. */
export const SUPPORT_FAMILIES = ["brand", "neutral", "red", "crimson", "pink", "plum", "purple", "violet", "indigo", "blue", "cyan", "sky", "teal", "mint", "green", "yellow", "golden", "orange", "bronze", "brown"];
export const SUPPORT_LABELS = { brand: "Primary", neutral: "Neutral", red: "Red", crimson: "Crimson", pink: "Pink", plum: "Plum", purple: "Purple", violet: "Violet", indigo: "Indigo", blue: "Blue", cyan: "Cyan", sky: "Sky", teal: "Teal", mint: "Mint", green: "Green", yellow: "Yellow", golden: "Golden", orange: "Orange", bronze: "Bronze", brown: "Brown" };
export const SECTOR_TONES = ["solid", "soft"];
/** The Figma styles "Color Chart Sector/<name>": Primary and Secondary follow the Primary and Neutral (Component Theme
 *  Chart/Sector/*), the other five are the project's choice. */
export const SECTOR_NAMES = ["primary", "secondary", "tertiary", "quaternary", "quinary", "senary", "septenary"];

/** Base Colors (Project) status roles and the ramps they alias in the Zen mode. */
export const STATUS_ROLES = { positive: "Grass", negative: "Tomato", warning: "Yellow", info: "Blue" };

export const MODE_VALUES = {
  componentTheme: ["brand-s1", "brand-s2", "neutral-s1", "neutral-s2", "neutral-s3", "neutral-s4", "neutral-s5", "neutral-s6", "neutral-s7"],
  density: ["compact", "comfortable"],
  radius: ["rounded", "smooth", "standard", "luxury"],
  typography: ["dashboard", "popular", "mobile"],
  emphasis: ["medium", "strong", "light"],
};

const HEX = /^#[0-9a-f]{6}$/i;

/* ── typography ─────────────────────────────────────────────────────────────────────────────────────────────── */

/** The fonts a role can take: Inter (bundled, Zen's own) and Google Fonts families that have 400, 500, 600 and 700 —
 *  the weights the Emphasis modes read (450 and 550 fall to the nearest). */
export const FONT_FAMILIES = [
  "Inter", "Be Vietnam Pro", "Roboto", "Open Sans", "Noto Sans", "Montserrat", "Plus Jakarta Sans", "Manrope", "DM Sans",
  "IBM Plex Sans", "Source Sans 3", "Nunito Sans", "Work Sans", "Poppins", "Lexend", "Outfit", "Figtree", "Sora",
  "Space Grotesk", "Raleway", "Lora", "Playfair Display", "Fraunces", "Noto Serif", "Source Serif 4",
];
/**
 * Fonts a project uploads (user, 2026-11-10: "làm upload font riêng từng project"): `theme.type.uploads`, each a family
 * name and its files (`faces`), one per weight and style, or one variable font for a range of weights. A file is named
 * by its own name and a hash of its bytes, as the uploaded photos are (builder/assets/uploads.ts); its bytes stay in the
 * browser (IndexedDB) and, on the dev server, in the project's fonts/ folder. Its CSS family is the name with the
 * project's id (uploadedFontName): @font-face is global, so one project's "Acme Sans" never draws another's or the
 * Studio's own text. A name the list above has is not free: the list's font would load instead.
 */
export const FONT_FORMATS = { woff2: "woff2", woff: "woff", ttf: "truetype", otf: "opentype" };
export const FONT_TYPES = { woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf" };
export const MAX_FONT_BYTES = 5 * 1024 * 1024;
export const MAX_FONT_FAMILIES = 8;
export const MAX_FONT_FACES = 18;
export const FONT_WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];
export const FONT_FILE = /^[a-z0-9][a-z0-9-]{0,60}-[0-9a-f]{8}\.(?:woff2|woff|ttf|otf)$/;
const FAMILY_NAME = /^[\p{L}\p{N}][\p{L}\p{N} ._&'-]{0,59}$/u;
/** What font a file is by its first bytes ("woff2", "woff", "ttf", "otf"), or null: the extension it is kept under. */
export function fontKindOf(bytes) {
  const tag = String.fromCharCode(...Array.from(bytes.subarray(0, 4)));
  if (tag === "wOF2") return "woff2";
  if (tag === "wOFF") return "woff";
  if (tag === "OTTO") return "otf";
  if (tag === "true" || tag === "\x00\x01\x00\x00") return "ttf";
  return null;
}
/** An uploaded family's CSS name in project `id` (the theme editor's draft is "draft"). */
export const uploadedFontName = (id, family) => `${family} (${id})`;
/** Whether `family` can name an uploaded font: a name of up to 60 letters, digits, spaces and . _ & ' -, not one the
 *  list has, not one of `taken` (lower case). */
export const freeFontFamily = (family, taken = []) => FAMILY_NAME.test(family) && ![...FONT_FAMILIES, ...taken].some((other) => other.toLowerCase() === family.toLowerCase());
/** The font-family value a role takes: an uploaded family by its CSS name, then Inter. */
export function projectFontStack(id, theme, family) {
  const uploaded = (theme.type?.uploads ?? []).some((font) => font.family === family);
  return `"${uploaded ? uploadedFontName(id, family) : family}", "Inter", sans-serif`;
}

/** The roles Typography Configuration names a family for (the plugin's Sans, Heading, Display, Button). */
export const TYPE_ROLES = ["sans", "heading", "display", "button"];
export const TYPE_SCALE_LIMITS = { base: { min: 10, max: 24 }, ratio: { min: 1, max: 1.62 } };
/** What a step of a custom scale can be set to by hand (px): its size, line height and letter spacing. */
export const TYPE_STEP_LIMITS = { size: { min: 4, max: 240 }, lineHeight: { min: 4, max: 320 }, letterSpacing: { min: -20, max: 20 } };
/* The plugin's Type Scale rows (zen-ds-figma-plugin src/ui/main.js TYPESCALE_PREVIEW_ROWS): token, steps from the base,
   line-height ratio, and the curated sizes / line heights it keeps at base 14 and 16 with ratio 1.14. */
const TYPE_SCALE_ROWS = [
  ["display-extra-1", 13, 1.128, 78, 88, 88, 100], ["display-extra-2", 12, 1.059, 68, 72, 78, 88], ["display-extra-3", 11, 1.133, 60, 68, 68, 72],
  ["display-1", 10, 1.154, 52, 60, 60, 68], ["display-2", 9, 1.13, 46, 52, 52, 60], ["display-3", 8, 1.2, 40, 48, 46, 52], ["display-4", 7, 1.222, 36, 44, 40, 48],
  ["heading-1", 6, 1.25, 32, 40, 36, 44], ["heading-2", 5, 1.286, 28, 36, 32, 40], ["heading-3", 4, 1.333, 24, 32, 28, 36], ["heading-4", 3, 1.4, 20, 28, 24, 32],
  ["subheading", 2, 1.444, 18, 26, 20, 28], ["body-extra", 1, 1.5, 16, 24, 18, 26], ["body-base", 0, 1.429, 14, 20, 16, 24],
  ["body-small", -1, 1.333, 12, 16, 14, 20], ["caption", -2, 1.6, 10, 16, 12, 16], ["label-small", -4, 1.5, 8, 12, 10, 16],
  // The plugin's Button-Label rows (zen-ds-figma-plugin src/plugin/code.js TYPE_TOKENS), which its Type Scale writes too
  // (user, 2026-11-30: "Chỗ này thiếu button label").
  ["button-label-xl", 1, 1.5, 16, 24, 20, 32], ["button-label-l", 0, 1.429, 14, 20, 16, 24], ["button-label-m", 0, 1.429, 14, 20, 16, 24],
  ["button-label-s", 0, 1.429, 14, 20, 16, 24], ["button-label-xs", -1, 1, 12, 12, 14, 16],
];

/** The steps of a type scale, largest first: the Typography tokens a custom scale sets. */
export const TYPE_SCALE_STEPS = TYPE_SCALE_ROWS.map(([token]) => token);

/** The shipped Typography modes a scale can start from. */
export const TYPE_SCALE_MODES = ["dashboard", "popular", "mobile"];
/* Each shipped mode's steps as Typography Configuration holds them (tokens/source/figma; "heading-1" is
   Typography/Font-Size/Heading-1 …): Project settings shows them in its Text styles table (user, 2026-11-27: "luôn hiện
   như plugin figma"), and a Custom scale made from a mode starts from them. */
const SHIPPED_TYPE = (() => {
  const values = new Map(typographyConfiguration["Typography Configuration"].tokens.map((token) => [token.name, token.valuesByMode]));
  const title = (word) => word[0].toUpperCase() + word.slice(1);
  return Object.fromEntries(TYPE_SCALE_MODES.map((mode) => {
    const read = (kind, token) => values.get(`Typography/${kind}/${typeStepName(token)}`)?.[title(mode)] ?? 0;
    return [mode, Object.fromEntries(TYPE_SCALE_STEPS.map((token) => [token, {
      size: Math.round(read("Font-Size", token)),
      lineHeight: Math.round(read("Line-Height", token)),
      letterSpacing: Math.round(read("Letter-Spacing", token) * 100) / 100 || 0,
    }]))];
  }));
})();

/** A step's Figma name: "heading-1" → "Heading-1", "button-label-xl" → "Button-Label-XL" (sizes in capitals). */
export function typeStepName(token) {
  return token.split("-").map((word) => (/^(?:x?[sml]|2?xl|xs)$/.test(word) ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1))).join("-");
}

/** A shipped Typography mode's steps (px), as projectTypeScale gives a scale's. */
export function shippedTypeScale(mode) {
  return Object.fromEntries(Object.entries(SHIPPED_TYPE[mode]).map(([token, value]) => [token, { ...value }]));
}

/**
 * A type scale's sizes: `{ "heading-1": { size, lineHeight, letterSpacing } … }` (px). Base and ratio make every step as
 * the plugin computes them, or `from` names the shipped mode the scale started from (its values, until base or ratio
 * change); `steps` holds what was set by hand on a step (user, 2026-11-26: "cho chỉnh typescale tuỳ ý", letter spacing
 * too), over the made value.
 */
export function projectTypeScale({ base, ratio, from, steps }) {
  const made = from ? shippedTypeScale(from) : madeTypeScale(base, ratio);
  return steps ? Object.fromEntries(Object.entries(made).map(([token, value]) => [token, { ...value, ...steps[token] }])) : made;
}

function madeTypeScale(base, ratio) {
  const preset = (base === 14 || base === 16) && Math.abs(ratio - 1.14) < 0.000001;
  return Object.fromEntries(TYPE_SCALE_ROWS.map(([token, offset, lhRatio, fs14, lh14, fs16, lh16]) => {
    let size;
    let lineHeight;
    if (preset) [size, lineHeight] = base === 14 ? [fs14, lh14] : [fs16, lh16];
    else {
      size = Math.round(base * ratio ** offset);
      lineHeight = Math.round(size * lhRatio);
      if (lineHeight % 4 === 1) lineHeight -= 1; else if (lineHeight % 4 === 3) lineHeight += 1;
      if (lineHeight % 2 !== 0) lineHeight += 1;
    }
    const scale = size / base;
    const letterSpacing = scale >= 2 ? Math.round(-0.02 * Math.log2(scale) * size * 100) / 100 : scale < 1 ? Math.round(0.01 * (1 / scale) * size * 100) / 100 : 0;
    return [token, { size, lineHeight, letterSpacing }];
  }));
}

/** The Google Fonts stylesheet for the theme's fonts other than Inter, or null. */
export function projectFontsUrl(theme) {
  const uploaded = new Set((theme.type?.uploads ?? []).map((font) => font.family));
  const families = [...new Set(TYPE_ROLES.map((role) => theme.type?.fonts?.[role]).filter((family) => family && family !== "Inter" && !uploaded.has(family)))];
  if (!families.length) return null;
  return `https://fonts.googleapis.com/css2?${families.map((family) => `family=${family.replace(/ /g, "+")}:wght@400;500;600;700`).join("&")}&display=swap`;
}

export function defaultProjectTheme() {
  return {
    primary: { ramp: "Zen" },
    neutral: { ramp: "Gray" },
    status: { ...STATUS_ROLES },
    // Slots 3–7: the Zen chart palette (Cyan, Violet, Yellow, Orange Solid, Green Soft).
    chart: [{ family: "cyan", tone: "solid" }, { family: "violet", tone: "solid" }, { family: "yellow", tone: "solid" }, { family: "orange", tone: "solid" }, { family: "green", tone: "soft" }],
    modes: { componentTheme: "brand-s1", density: "compact", radius: "rounded", typography: "dashboard", emphasis: "medium" },
    // Inter for every role; `scale` null: the Typography mode's own sizes; no fonts of its own.
    type: { fonts: { sans: "Inter", heading: "Inter", display: "Inter", button: "Inter" }, scale: null, uploads: [] },
  };
}

/** The data-brand of a project's brand: its theme's (`p-<id>`), or another of its brands' (`p-<id>--<key>`: a project id
 *  never holds "--", so no other project's mode can take it). */
export const projectBrand = (id, key) => (key ? `p-${id}--${key}` : `p-${id}`);

/** What a brand owns: the theme's colours, the Base Colors (Project) values. Fonts, radius, sizes stay the project's. */
export const BRAND_FIELDS = ["primary", "neutral", "status", "chart"];
export const BRAND_KEY = /^[a-z0-9]{1,16}$/;
/** Brands besides the theme's own. */
export const MAX_BRANDS = 8;

/** The project's brands in the Variables window's order: its theme's first (named `brandName`, else the project's
 *  name), then the others. `key` null is the theme's. */
export function projectBrands(project) {
  return [
    { key: null, name: project.brandName ?? project.name, brand: projectBrand(project.id) },
    ...(project.brands ?? []).map((each) => ({ key: each.key, name: each.name, brand: projectBrand(project.id, each.key) })),
  ];
}

/** The theme a brand draws: the project's, its colours replaced by the brand's. */
export function brandTheme(project, key) {
  const brand = key ? (project.brands ?? []).find((each) => each.key === key) : null;
  return brand ? { ...project.theme, ...brand.colors } : project.theme;
}

/** A free key for a new brand ("b2", "b3"…). */
export function brandKeyFor(project) {
  const taken = new Set((project.brands ?? []).map((each) => each.key));
  for (let n = 2; ; n += 1) if (!taken.has(`b${n}`)) return `b${n}`;
}

/** A brand name no other brand of the project has: `name`, else "name 2", "name 3"… */
export function freeBrandName(project, name, except) {
  const taken = new Set(projectBrands(project).filter((each) => each.key !== except).map((each) => each.name));
  if (!taken.has(name)) return name;
  for (let n = 2; ; n += 1) if (!taken.has(`${name} ${n}`)) return `${name} ${n}`;
}

function normalizeBrands(input, theme, errors) {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input)) {
    errors.push("brands: not a list");
    return [];
  }
  const brands = [];
  for (const [index, raw] of input.entries()) {
    if (brands.length >= MAX_BRANDS) {
      errors.push(`brands: at most ${MAX_BRANDS} besides the theme's`);
      break;
    }
    const key = raw?.key;
    const name = typeof raw?.name === "string" ? raw.name.trim().slice(0, 40) : "";
    if (typeof key !== "string" || !BRAND_KEY.test(key) || brands.some((each) => each.key === key)) {
      errors.push(`brands[${index}].key: ${JSON.stringify(key)} must match ${BRAND_KEY} once`);
      continue;
    }
    if (!name) {
      errors.push(`brands[${index}].name: a brand needs a name`);
      continue;
    }
    const colors = raw.colors && typeof raw.colors === "object" ? raw.colors : {};
    const full = normalizeTheme({ ...theme, ...Object.fromEntries(BRAND_FIELDS.filter((field) => field in colors).map((field) => [field, colors[field]])) }, errors);
    brands.push({ key, name, colors: Object.fromEntries(BRAND_FIELDS.map((field) => [field, full[field]])) });
  }
  return brands;
}

/** A free id for a project name ("Acme CRM" → "acme-crm", then "acme-crm-2"…). */
export function projectIdFor(name, taken = new Set()) {
  const base = String(name ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "project";
  if (!taken.has(base)) return base;
  for (let n = 2; ; n += 1) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

const pick = (value, allowed, fallback, path, errors) => {
  if (value === undefined) return fallback;
  if (allowed.includes(value)) return value;
  errors.push(`${path}: ${JSON.stringify(value)} is not one of ${allowed.join(", ")}`);
  return fallback;
};

function colourSource(value, ramps, fallback, path, errors, { tint = false } = {}) {
  if (value && typeof value === "object") {
    if (typeof value.ramp === "string" && ramps.includes(value.ramp)) return { ramp: value.ramp };
    if (typeof value.hex === "string" && HEX.test(value.hex)) return { hex: value.hex.toUpperCase() };
    if (tint && value.tint === "primary") return { tint: "primary" };
  }
  if (value !== undefined) errors.push(`${path}: ${JSON.stringify(value)} is not a ramp name${tint ? ", a tint" : ""} or a #RRGGBB colour`);
  return { ...fallback };
}

/**
 * A status role's colour (user, 2026-11-26: "Phần status color … cho phép thêm màu mới vào chứ k chỉ chọn màu có sẵn"):
 * a shipped ramp's name, as projects always wrote it, or `{ hex }` for a colour of the project's own, whose ramp is
 * generated as the Primary's. A colour that is a shipped ramp's step 9 is that ramp.
 */
function statusSource(value, fallback, path, errors) {
  if (typeof value === "string" && PRIMARY_RAMPS.includes(value)) return value;
  if (value && typeof value === "object" && typeof value.hex === "string" && HEX.test(value.hex)) {
    const hex = value.hex.toUpperCase();
    return PRIMARY_RAMPS.find((name) => RAMPS[name] === hex) ?? { hex };
  }
  if (value !== undefined) errors.push(`${path}: ${JSON.stringify(value)} is not a ramp name or { hex: "#RRGGBB" }`);
  return fallback;
}

/** A status role's colour as its step 9: the shipped ramp's, or the project's own. */
export const statusAnchor = (source) => (typeof source === "string" ? RAMPS[source] : source.hex);

/** A face's weight: one of FONT_WEIGHTS, or a variable font's [min, max] within 1–1000; null when neither. */
function faceWeight(value) {
  if (FONT_WEIGHTS.includes(value)) return value;
  if (Array.isArray(value) && value.length === 2 && value.every((n) => Number.isInteger(n) && n >= 1 && n <= 1000) && value[0] < value[1]) return [value[0], value[1]];
  return null;
}

/** The uploaded fonts made safe: a free family name each, files the pattern names, at most 8 families of 18 files. */
function normalizeUploads(input, errors) {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input)) { errors.push("theme.type.uploads: not a list"); return []; }
  const out = [];
  for (const [index, entry] of input.entries()) {
    const at = `theme.type.uploads[${index}]`;
    if (out.length >= MAX_FONT_FAMILIES) { errors.push(`${at}: a project uploads at most ${MAX_FONT_FAMILIES} fonts`); break; }
    const family = typeof entry?.family === "string" ? entry.family.trim().replace(/\s+/g, " ") : "";
    if (!freeFontFamily(family, out.map((font) => font.family))) { errors.push(`${at}.family: ${JSON.stringify(entry?.family)} is not a free font name`); continue; }
    const faces = [];
    for (const face of Array.isArray(entry.faces) ? entry.faces : []) {
      const weight = faceWeight(face?.weight);
      if (typeof face?.file !== "string" || !FONT_FILE.test(face.file) || weight === null || faces.some((other) => other.file === face.file)) { errors.push(`${at}: ${JSON.stringify(face?.file)} is not a font file with a weight`); continue; }
      if (faces.length >= MAX_FONT_FACES) { errors.push(`${at}: a font has at most ${MAX_FONT_FACES} files`); break; }
      faces.push({ file: face.file, weight, style: face.style === "italic" ? "italic" : "normal", vietnamese: face.vietnamese !== false });
    }
    if (!faces.length) { errors.push(`${at}: ${family} has no font file`); continue; }
    out.push({ family, faces });
  }
  return out;
}

/** A custom scale's steps set by hand, made safe: known steps only, each value a number within TYPE_STEP_LIMITS (sizes
 *  and line heights whole px, letter spacing to 0.01 px); null when none is left. */
function typeSteps(input, errors) {
  if (input === undefined || input === null) return null;
  if (typeof input !== "object") { errors.push("theme.type.scale.steps: not an object"); return null; }
  const out = {};
  for (const [token, step] of Object.entries(input)) {
    if (!TYPE_SCALE_STEPS.includes(token) || !step || typeof step !== "object") { errors.push(`theme.type.scale.steps.${token}: not a step of the scale`); continue; }
    const own = {};
    for (const [key, { min, max }] of Object.entries(TYPE_STEP_LIMITS)) {
      const value = step[key];
      if (value === undefined) continue;
      if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) { errors.push(`theme.type.scale.steps.${token}.${key}: ${JSON.stringify(value)} is not ${min}–${max} px`); continue; }
      own[key] = key === "letterSpacing" ? Math.round(value * 100) / 100 : Math.round(value);
    }
    if (Object.keys(own).length) out[token] = own;
  }
  return Object.keys(out).length ? out : null;
}

/** A theme made safe: every field present, every value one Studio knows. */
export function normalizeTheme(input, errors = []) {
  const base = defaultProjectTheme();
  const theme = input && typeof input === "object" ? input : {};
  const status = {};
  for (const [role, ramp] of Object.entries(STATUS_ROLES)) status[role] = statusSource(theme.status?.[role], ramp, `theme.status.${role}`, errors);
  const chart = base.chart.map((fallback, index) => {
    const slot = Array.isArray(theme.chart) ? theme.chart[index] : undefined;
    if (slot === undefined) return fallback;
    return { family: pick(slot?.family, SUPPORT_FAMILIES, fallback.family, `theme.chart[${index}].family`, errors), tone: pick(slot?.tone, SECTOR_TONES, fallback.tone, `theme.chart[${index}].tone`, errors) };
  });
  const modes = {};
  for (const [key, values] of Object.entries(MODE_VALUES)) modes[key] = pick(theme.modes?.[key], values, base.modes[key], `theme.modes.${key}`, errors);
  const uploads = normalizeUploads(theme.type?.uploads, errors);
  const families = [...uploads.map((font) => font.family), ...FONT_FAMILIES];
  const fonts = {};
  for (const role of TYPE_ROLES) fonts[role] = pick(theme.type?.fonts?.[role], families, base.type.fonts[role], `theme.type.fonts.${role}`, errors);
  let scale = null;
  const rawScale = theme.type?.scale;
  if (rawScale && typeof rawScale === "object") {
    const { base: size, ratio } = rawScale;
    const within = (value, { min, max }) => typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
    if (within(size, TYPE_SCALE_LIMITS.base) && within(ratio, TYPE_SCALE_LIMITS.ratio)) {
      scale = { base: Math.round(size), ratio: Math.round(ratio * 1000) / 1000 };
      if (TYPE_SCALE_MODES.includes(rawScale.from)) scale.from = rawScale.from;
      else if (rawScale.from !== undefined) errors.push(`theme.type.scale.from: ${JSON.stringify(rawScale.from)} is not a shipped Typography mode`);
      const steps = typeSteps(rawScale.steps, errors);
      if (steps) scale.steps = steps;
    } else errors.push(`theme.type.scale: ${JSON.stringify(rawScale)} needs a base of 10–24 and a ratio of 1–1.62`);
  } else if (rawScale !== undefined && rawScale !== null) errors.push(`theme.type.scale: ${JSON.stringify(rawScale)} is not a scale`);
  return {
    primary: colourSource(theme.primary, PRIMARY_RAMPS, base.primary, "theme.primary", errors),
    neutral: colourSource(theme.neutral, ["Gray"], base.neutral, "theme.neutral", errors, { tint: true }),
    status,
    chart,
    modes,
    type: { fonts, scale, uploads },
  };
}

/**
 * The libraries a project's pages use (its Libraries dialog, Figma's ⌥⌘O; spec docs/research/studio-libraries-spec-
 * 2026-10-22.md): Zen, the project's own components and its theme, each on unless project.json says false.
 */
export const PROJECT_LIBRARIES = ["zen", "components", "theme"];
export const defaultLibraries = () => ({ zen: true, components: true, theme: true });
export function normalizeLibraries(input) {
  const value = input && typeof input === "object" ? input : {};
  return Object.fromEntries(PROJECT_LIBRARIES.map((key) => [key, value[key] !== false]));
}

/**
 * The language a project's pages are in (user, 2026-10-25, BACKLOG-user-and-later P3): ZenProvider's `locale` for its
 * frames on the canvas, in Play and Present, on a phone and in the exports (dates, the components' built-in labels, the
 * frames' `lang`), and the Figma push's text. The languages labels.ts ships; a project without one is US English, so
 * nothing changes until the person picks another. Each named in its own language.
 */
export const PROJECT_LOCALES = { "en-US": "English", "vi-VN": "Tiếng Việt" };
export const DEFAULT_LOCALE = "en-US";
export const normalizeLocale = (input) => (Object.hasOwn(PROJECT_LOCALES, input) ? input : DEFAULT_LOCALE);

/** project.json made safe. `errors` names what was replaced by a default; a bad id or name is fatal (project null). */
export function normalizeProject(input) {
  const errors = [];
  const value = input && typeof input === "object" ? input : {};
  if (typeof value.id !== "string" || !PROJECT_ID.test(value.id)) return { project: null, errors: [`id: ${JSON.stringify(value.id)} must match ${PROJECT_ID}`] };
  const name = typeof value.name === "string" ? value.name.trim().slice(0, 80) : "";
  if (!name) return { project: null, errors: ["name: a project needs a name"] };
  const now = Date.now();
  const project = {
    format: PROJECT_FORMAT,
    id: value.id,
    name,
    createdAt: Number.isFinite(value.createdAt) ? value.createdAt : now,
    updatedAt: Number.isFinite(value.updatedAt) ? value.updatedAt : now,
    theme: normalizeTheme(value.theme, errors),
    libraries: normalizeLibraries(value.libraries),
    locale: normalizeLocale(value.locale),
  };
  if (value.locale !== undefined && project.locale !== value.locale) errors.push(`locale: ${JSON.stringify(value.locale)} is not one of ${Object.keys(PROJECT_LOCALES).join(", ")}`);
  // Brands: written only once a project has more than its theme's, so a one-brand project.json stays as it was.
  const brands = normalizeBrands(value.brands, project.theme, errors);
  if (brands.length) project.brands = brands;
  const brandName = typeof value.brandName === "string" ? value.brandName.trim().slice(0, 40) : "";
  if (brandName && brandName !== name) project.brandName = brandName;
  if (value.brand !== undefined && value.brand !== null) {
    if (brands.some((each) => each.key === value.brand)) project.brand = value.brand;
    else errors.push(`brand: ${JSON.stringify(value.brand)} is not one of the project's brands`);
  }
  // Mode names are the Variables window's columns: one each (a hand-written copy may repeat one).
  for (const each of brands) {
    const others = new Set([project.brandName ?? name, ...brands.filter((other) => other !== each).map((other) => other.name)]);
    if (others.has(each.name)) {
      let n = 2;
      while (others.has(`${each.name} ${n}`)) n += 1;
      errors.push(`brands: ${JSON.stringify(each.name)} named twice`);
      each.name = `${each.name} ${n}`;
    }
  }
  return { project, errors };
}

/** The neutral a "tinted" Neutral starts from: Gray's lightness and a little of the Primary's hue. */
export function tintedNeutralAnchor(primaryHex) {
  const gray = hexToOklch(RAMPS.Gray);
  const primary = hexToOklch(primaryHex);
  return oklchToHex(gray.L, Math.min(0.02, primary.C), primary.H).toUpperCase();
}

const anchorOf = (source) => (source.ramp ? RAMPS[source.ramp] : source.hex);

/* ── chart suggestion ──────────────────────────────────────────────────────────────────────────────────────────── */
/* Chart sectors 3–7 suggested from the Primary (user, 2026-11-11: "tự gợi ý bản màu cho chart … khi tôi đổi màu brand"):
 * the Zen palette (Cyan, Violet, Yellow, Orange, Green Soft around Zen pink) turned by the Primary's hue. Each sector
 * takes the support family nearest its turned hue that stays CHART_MIN_DISTANCE (OKLab) from the Primary, Gray and the
 * sectors before it; Brown is left out (muddy beside the others). For Zen it gives the Zen palette back. */
const CHART_MIN_DISTANCE = 0.12;
const familyRamp = (family) => (family === "red" ? "Tomato" : family === "green" ? "Grass" : family[0].toUpperCase() + family.slice(1));
const oklab = (hex) => {
  const { L, C, H } = hexToOklch(hex);
  const rad = (H * Math.PI) / 180;
  return { L, H, a: C * Math.cos(rad), b: C * Math.sin(rad) };
};
const labDistance = (p, q) => Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b);
const hueDistance = (x, y) => { const d = Math.abs(x - y) % 360; return d > 180 ? 360 - d : d; };
const CHART_FAMILIES = SUPPORT_FAMILIES.filter((family) => !["brand", "neutral", "brown"].includes(family)).map((family) => ({ family, ...oklab(RAMPS[familyRamp(family)]) }));
const ZEN_CHART = defaultProjectTheme().chart;
const CHART_TURNS = ZEN_CHART.map(({ family }) => ((oklab(RAMPS[familyRamp(family)]).H - oklab(RAMPS.Zen).H + 540) % 360) - 180);

/** Sectors 3–7 for a Primary colour (hex), the tones as Zen's (four Solid, the last Soft). */
export function suggestedChart(primaryHex) {
  const primary = oklab(primaryHex);
  const taken = [primary, oklab(RAMPS.Gray)];
  return CHART_TURNS.map((turn, index) => {
    const target = (primary.H + turn + 360) % 360;
    let best = null;
    let bestScore = Infinity;
    for (const candidate of CHART_FAMILIES) {
      if (taken.includes(candidate)) continue;
      const nearest = Math.min(...taken.map((other) => labDistance(candidate, other)));
      const score = hueDistance(candidate.H, target) + (nearest < CHART_MIN_DISTANCE ? 1000 + (CHART_MIN_DISTANCE - nearest) * 1e4 : 0);
      if (score < bestScore) { bestScore = score; best = candidate; }
    }
    taken.push(best);
    return { family: best.family, tone: ZEN_CHART[index].tone };
  });
}

const sameChart = (a, b) => a.length === b.length && a.every((slot, index) => slot.family === b[index].family && slot.tone === b[index].tone);

/** Whether the theme's sectors 3–7 still follow its Primary: the suggestion for it, or Zen's untouched palette. */
export const chartFollowsPrimary = (theme) => sameChart(theme.chart, suggestedChart(anchorOf(theme.primary))) || sameChart(theme.chart, ZEN_CHART);

/**
 * The project's Primary and Neutral ramps as the plugin makes them: Neutral first (its Dark step 1 is the dark canvas
 * every other dark ramp is generated against), then Primary. `alias` names a shipped ramp the CSS points at instead of
 * writing values. On-Brand: the text on the Primary's steps 9 / 10 / 11 (Default / Hover / Pressed), white or 86% black
 * by APCA, as the plugin decides it; `lc` is its APCA contrast on step 9.
 */
export function projectPalettes(theme) {
  const primaryHex = anchorOf(theme.primary);
  const neutralHex = theme.neutral.tint ? tintedNeutralAnchor(primaryHex) : anchorOf(theme.neutral);
  const neutral = { ...generateExpectedPalette(neutralHex, true), anchor: neutralHex, alias: theme.neutral.ramp ?? null };
  const primary = { ...generateExpectedPalette(primaryHex, false, neutral.darkBackground), anchor: primaryHex, alias: theme.primary.ramp ?? null };
  const on = (solid) => {
    const fill = solid[8];
    const text = calculateOnBrandColor(fill);
    return { default: text, hover: calculateOnBrandStateColor(solid[9], text), pressed: calculateOnBrandStateColor(solid[10], text), lc: Math.round(Math.abs(apcaContrast(text === "#ffffff" ? "#ffffff" : "#000000", fill))) };
  };
  // The status roles: a shipped ramp stays an alias; a colour of the project's own gets its ramp generated as the
  // Primary's. `lc`: the APCA contrast of their solids' text (Content/On-Colors, white) on step 9.
  const status = Object.fromEntries(Object.entries(theme.status).map(([role, source]) => {
    const anchor = statusAnchor(source);
    const lc = Math.round(Math.abs(apcaContrast("#ffffff", anchor)));
    return [role, typeof source === "string" ? { anchor, alias: source, lc } : { ...generateExpectedPalette(anchor, false, neutral.darkBackground), anchor, alias: null, lc }];
  }));
  return { primary, neutral, status, onBrand: { light: on(primary.lightSolid), dark: on(primary.darkSolid) } };
}

const kebab = (name) => name.toLowerCase();
const steps = (prefix, values) => values.map((value, index) => `  --zen-${prefix}-${index + 1}: ${value.toUpperCase()};`);
const aliasSteps = (prefix, side, ramp, alpha) => Array.from({ length: 12 }, (_, index) => `  --zen-${prefix}-${index + 1}: var(--zen-${side}-${kebab(ramp)}${alpha ? "-alpha" : ""}-${index + 1});`);

function rampLines(role, palette) {
  if (palette.alias) return ["light", "dark"].flatMap((side) => [...aliasSteps(`${side}-${role}`, side, palette.alias, false), ...aliasSteps(`${side}-${role}-alpha`, side, palette.alias, true)]);
  return [
    ...steps(`light-${role}`, palette.lightSolid), ...steps(`light-${role}-alpha`, palette.lightAlpha),
    ...steps(`dark-${role}`, palette.darkSolid), ...steps(`dark-${role}-alpha`, palette.darkAlpha),
  ];
}

const cssHex = (hex) => hex.toUpperCase();

/**
 * The project's mode as CSS. Two blocks:
 * - Base Colors (Project): Brand, Neutral, the status roles and On-Brand on `[data-brand="p-<id>"]`, again on a nested
 *   contrast scope (tokens.css re-declares the Zen aliases under `:where([data-contrast])`, which would reset a
 *   project's aliases to Zen).
 * - Chart sectors 3–7 on the project and on every `[data-theme]` inside it: they read semantic Support tokens, which
 *   each theme scope declares anew, so a dark frame on a light canvas gets the dark colours.
 * An element with its own data-brand inside the project (Studio's chrome) keeps its brand. `brand` names another
 * data-brand value (the theme editor's draft, "studio-draft"). `fontUrl(file)`: where an uploaded font's file is (theme.css
 * beside its fonts/ folder by default; the Studio's object URL); null leaves that file out.
 */
export function projectThemeCss(id, theme, { name, brand = projectBrand(id), fontUrl = (file) => `fonts/${file}`, faces: withFaces = true } = {}) {
  const palettes = projectPalettes(theme);
  const base = [
    ...rampLines("brand", palettes.primary),
    ...rampLines("neutral", palettes.neutral),
    ...Object.entries(palettes.status).flatMap(([role, palette]) => rampLines(role, palette)),
    ...["light", "dark"].flatMap((side) => ["default", "hover", "pressed"].map((state) => `  --zen-${side}-on-brand-${state}: ${cssHex(palettes.onBrand[side][state])};`)),
  ];
  const chart = theme.chart.flatMap((slot, index) => {
    const sector = SECTOR_NAMES[index + 2];
    return [
      `  --zen-chart-sector-${sector}: var(--zen-color-background-support-${slot.family}-${slot.tone});`,
      `  --zen-chart-sector-${sector}-subtle: var(--zen-color-background-support-${slot.family}-subtle);`,
    ];
  });
  const scope = `[data-brand="${brand}"]`;
  // Typography Configuration's values on every [data-typography] (ZenProvider writes it on each frame), so the project's
  // fonts and scale win over the shipped mode's whatever mode a frame takes. Code (dev) keeps JetBrains Mono.
  const fonts = theme.type?.fonts ?? {};
  const type = [
    ...TYPE_ROLES.filter((role) => fonts[role] && fonts[role] !== "Inter").map((role) => `  --zen-typography-font-family-${role}: ${projectFontStack(id, theme, fonts[role])};`),
    ...Object.entries(theme.type?.scale ? projectTypeScale(theme.type.scale) : {}).flatMap(([token, value]) => [
      `  --zen-typography-font-size-${token}: ${value.size}px;`,
      `  --zen-typography-line-height-${token}: ${value.lineHeight}px;`,
      `  --zen-typography-letter-spacing-${token}: ${value.letterSpacing}px;`,
    ]),
  ];
  const fontsUrl = withFaces ? projectFontsUrl(theme) : null;
  const faces = (withFaces ? theme.type?.uploads ?? [] : []).flatMap((font) => font.faces.flatMap((face) => {
    const url = fontUrl(face.file);
    if (!url) return [];
    const weight = Array.isArray(face.weight) ? face.weight.join(" ") : face.weight;
    return [`@font-face { font-family: "${uploadedFontName(id, font.family)}"; src: url("${url}") format("${FONT_FORMATS[face.file.split(".").pop()]}"); font-weight: ${weight}; font-style: ${face.style}; font-display: swap; }`];
  }));
  return [
    // First in the sheet, as @import must be (projectStore lifts it above the other projects' modes).
    ...(fontsUrl ? [`@import url("${fontsUrl}");`] : []),
    `/* Zen Studio project ${JSON.stringify(name ?? id)}: Base Colors (Project) mode ${brand}. Generated from`,
    `   .zen-studio/projects/${id}/project.json by tools/studio/project-theme.mjs — edit the project's theme in Studio. */`,
    ...(faces.length ? [...faces, ""] : []),
    `${scope},`,
    `${scope} [data-contrast]:not([data-brand]) {`,
    ...base,
    "}",
    "",
    `${scope},`,
    `${scope} [data-theme]:not([data-brand]) {`,
    ...chart,
    "}",
    "",
    ...(type.length ? [`${scope}[data-typography],`, `${scope} [data-typography]:not([data-brand]) {`, ...type, "}", ""] : []),
  ].join("\n");
}

/** Every brand's mode as CSS (theme.css, the Studio's sheet): the theme's with the project's fonts, then each other
 *  brand's on its own data-brand (the same fonts, declared once). */
export function projectCss(project, { fontUrl } = {}) {
  return [
    projectThemeCss(project.id, project.theme, { name: project.name, ...(fontUrl ? { fontUrl } : {}) }),
    ...(project.brands ?? []).map((each) => projectThemeCss(project.id, brandTheme(project, each.key), { name: `${project.name} · ${each.name}`, brand: projectBrand(project.id, each.key), faces: false })),
  ].join("\n");
}

const capital = (word) => word[0].toUpperCase() + word.slice(1);
/**
 * The project's mode as Figma variable values of Base Colors (Project): `{ "Light/Brand/9": "{Light/Indigo/9}" | "#4F46E5",
 * … }` — the variables projectThemeCss declares, by their Figma names (Brand, Neutral, the status roles, each 12 solid +
 * 12 alpha steps per side; On-Brand Default / Hover / Pressed). The Variables window shows it as the project's column; a
 * Figma export writes it as the project's mode. Variables it leaves out keep the Zen mode's value.
 */
export function projectBaseValues(theme) {
  const palettes = projectPalettes(theme);
  const values = {};
  const ramp = (role, palette) => {
    for (const [side, solid, alpha] of [["Light", "lightSolid", "lightAlpha"], ["Dark", "darkSolid", "darkAlpha"]]) {
      for (let index = 0; index < 12; index += 1) {
        values[`${side}/${role}/${index + 1}`] = palette.alias ? `{${side}/${palette.alias}/${index + 1}}` : palette[solid][index].toUpperCase();
        values[`${side}/${role}-Alpha/${index + 1}`] = palette.alias ? `{${side}/${palette.alias}-Alpha/${index + 1}}` : palette[alpha][index].toUpperCase();
      }
    }
  };
  ramp("Brand", palettes.primary);
  ramp("Neutral", palettes.neutral);
  for (const [role, palette] of Object.entries(palettes.status)) ramp(capital(role), palette);
  for (const side of ["light", "dark"]) for (const state of ["default", "hover", "pressed"]) values[`${capital(side)}/On-Brand-${capital(state)}`] = palettes.onBrand[side][state].toUpperCase();
  return values;
}

/** The ZenProvider / data-* modes a project's frames render in (Light / Dark stays the canvas's own switch). */
export function projectModes(theme) {
  const { componentTheme, density, radius, typography, emphasis } = theme.modes;
  return { componentTheme, density, radius, typography, emphasis };
}
