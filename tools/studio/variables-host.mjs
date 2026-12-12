// The dev server's side of the Variables window (Zen Studio P5, 2026-10-17; spec
// docs/research/studio-figma-native-parity-2026-10-17.md §10). The token sources (tokens/source/figma/*.json) are Studio
// files like the examples: read through /source, changed by /variable-edit as drafts (undo, history, Save), and while
// one has a draft the dev server serves src/styles/tokens.css built from the drafts by the token build's own code
// (scripts/token-outputs.mjs), so the canvas shows a value at once. A save runs the token build and the coverage check,
// and keeps the text each file had before its first save since the last hand-over to Figma: the package for the Zen
// plugin (`zen-studio-variables`) is the difference from those texts to the disk.
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { HIGH_CONTRAST_MODE, highContrastValues, neutralRampsOf } from "../../scripts/high-contrast.mjs";
import { isCreatedSlug, sourceFiles, tokenOutputs } from "../../scripts/token-outputs.mjs";
import { TOKEN_SOURCE, VariableEditError, aliasReaders, applyVariableOps, collectionFileOf, cssNameOf, readCollection, variablesOf, variablesPackage } from "./variables.mjs";

export const TOKENS_CSS = "src/styles/tokens.css";
const TOKEN_DIR = "tokens/source/figma";
/** A collection file: one of the 11 Figma exports or one made in Zen Studio (tokens/source/figma/<slug>.json). */
export const isTokenSource = (rel) => typeof rel === "string" && TOKEN_SOURCE.test(rel);

const GLOBAL_COLORS = "tokens/source/figma/global-colors.json";
const BASE_COLORS = "tokens/source/figma/base-colors-project.json";

/**
 * Global Colors' Zen-High-Contrast mode follows its Zen values by the high-contrast algorithm (scripts/high-contrast.mjs,
 * the Zen plugin writes the same after every Global Colors change in Figma): written again after each edit.
 */
function withHighContrast(text, baseText) {
  const collection = readCollection(text);
  if (!collection.modes.includes(HIGH_CONTRAST_MODE)) return text;
  const values = highContrastValues({ tokens: collection.tokens }, neutralRampsOf(readCollection(baseText)));
  for (const token of collection.tokens) token.valuesByMode = { ...token.valuesByMode, [HIGH_CONTRAST_MODE]: values.get(token.name) ?? token.valuesByMode.Zen };
  return `${JSON.stringify({ [collection.name]: { modes: collection.modes, tokens: collection.tokens } }, null, 2)}\n`;
}

/** Where the hand-over to Figma keeps its base texts (beside the builder pages, out of git). */
const FIGMA_BASE = ".zen-studio/variables-figma.json";
/** Generated files: they repeat every token, so they never count as a reader. */
const GENERATED = /^src\/(?:styles\/tokens\.css|tokens\/|icons\/generated\/)|\.generated\.[a-z]+$/;

const run = (cwd, script) => new Promise((resolve) => {
  execFile(process.execPath, [script], { cwd, maxBuffer: 8 * 1024 * 1024 }, (error, stdout, stderr) => {
    resolve({ step: script, ok: !error, output: `${stdout}${stderr}`.trim().split("\n").slice(-12).join("\n") });
  });
});

/**
 * `realRoot()`: the repo root with links resolved (draft keys are relative to it). `drafts`: the server's Map of
 * drafts (file → { content, … }).
 */
export function variablesHost({ realRoot, drafts, projectPageDirs = () => [] }) {
  const disk = (rel) => fs.readFileSync(path.join(realRoot(), rel), "utf8");
  const textOf = (rel) => drafts.get(rel)?.content ?? disk(rel);
  /** The collections in the build's order (scripts/token-outputs.mjs sourceFiles): the folder's files and the
   *  collections made in Zen Studio that are only a draft yet. [file name, slug, repo path] each. */
  const sources = () => {
    let names = [];
    try { names = fs.readdirSync(path.join(realRoot(), TOKEN_DIR)); } catch { /* no folder: none */ }
    const drafted = [...drafts.keys()].filter(isTokenSource).map((rel) => rel.slice(TOKEN_DIR.length + 1));
    // A collection deleted here (its draft is "") is gone already, as Figma's is.
    return sourceFiles([...names, ...drafted]).map(([file, slug]) => [file, slug, `${TOKEN_DIR}/${file}`]).filter(([, , rel]) => (drafts.has(rel) ? drafts.get(rel).content !== "" : fs.existsSync(path.join(realRoot(), rel))));
  };
  const tokenFiles = () => sources().map(([, , rel]) => rel);

  let cache = { drafts: [], css: null };
  /** tokens.css as the build writes it from the token sources and their drafts; null without a token draft. */
  function draftCss() {
    const list = sources();
    const drafted = list.map(([, , rel]) => drafts.get(rel) ?? null);
    if (!drafted.some(Boolean)) return null;
    if (cache.css !== null && drafted.length === cache.drafts.length && drafted.every((draft, index) => draft === cache.drafts[index])) return cache.css;
    const byFile = new Map(list.map(([file, , rel]) => [file, rel]));
    try {
      const { css } = tokenOutputs({
        readSource: (file) => JSON.parse(textOf(byFile.get(file))),
        files: list.map(([file, slug]) => [file, slug]),
        motion: JSON.parse(disk("tokens/source/motion.json")),
        warn: () => {},
      });
      cache = { drafts: drafted, css };
      return css;
    } catch {
      // A draft the build refuses (an edit checks first, so only a hand-written draft): the saved tokens stay.
      return null;
    }
  }

  /** Every collection as the Studio sees it now (drafts included). */
  function collections(sha1) {
    return sources().map(([, slug, rel]) => {
      const text = textOf(rel);
      const collection = readCollection(text);
      // Made in Zen Studio: it can be renamed and deleted; its docs group (layer, purpose) is in its file.
      const made = isCreatedSlug(slug) ? { created: true, layer: collection.body.layer ?? "semantic", ...(collection.body.purpose ? { purpose: collection.body.purpose } : {}) } : {};
      return { file: rel, name: collection.name, modes: collection.modes, tokens: collection.tokens, hash: sha1(text), draft: drafts.has(rel), ...made };
    });
  }
  const isFixed = (rel) => !isCreatedSlug(path.basename(rel, ".json"));

  /** The source files under src/ that read a variable: by its CSS name (`--zen-…`, `css`) or its Figma name in quotes
   *  (`quoted`: a lookup by name, which a rename would break; the CSS name survives as the build's alias). */
  function codeReaders(names) {
    const wanted = names.map((name) => ({ name, css: new RegExp(`--zen-${cssNameOf(name)}(?![a-z0-9-])`), quoted: [`"${name}"`, `'${name}'`, `\`${name}\``] }));
    const found = new Map(names.map((name) => [name, { css: [], quoted: [] }]));
    const walk = (dir) => {
      for (const entry of fs.readdirSync(path.join(realRoot(), dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) { walk(rel); continue; }
        if (!/\.(css|tsx?|mjs)$/.test(entry.name) || GENERATED.test(rel)) continue;
        const text = drafts.get(rel)?.content ?? fs.readFileSync(path.join(realRoot(), rel), "utf8");
        for (const want of wanted) {
          if (want.css.test(text)) found.get(want.name).css.push(rel);
          if (want.quoted.some((quoted) => text.includes(quoted))) found.get(want.name).quoted.push(rel);
        }
      }
    };
    walk("src");
    return found;
  }

  /** A collection's ZenProvider axis: its data-* attribute and prop (scripts/token-outputs.mjs modeSelector, ZenProvider). */
  const MODE_AXIS = {
    "Base Colors (Project)": ["brand", "brand"], "Mode Colors (Semantic)": ["theme", "theme"], "Component Theme": ["component-theme", "componentTheme"],
    "Component Size": ["density", "density"], "Corner Radius": ["radius", "radius"], "Emphasis Level": ["emphasis", "emphasis"],
    "Breakpoint & Grids": ["breakpoint", "breakpoint"], "Typography Configuration": ["typography", "typography"],
  };

  /** The source files under src/ that use a mode by its id: `data-<axis>="id"` (CSS or JSX) or the ZenProvider prop. */
  function modeReaders(collection, mode) {
    const axis = MODE_AXIS[collection];
    if (!axis) return [];
    const id = cssNameOf(mode).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`data-${axis[0]}=["']${id}["']|\\b${axis[1]}(=|:\\s*|=\\{)["']${id}["']`);
    const found = [];
    const walk = (dir) => {
      for (const entry of fs.readdirSync(path.join(realRoot(), dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) { walk(rel); continue; }
        if (!/\.(css|tsx?|mjs)$/.test(entry.name) || GENERATED.test(rel)) continue;
        const text = drafts.get(rel)?.content ?? fs.readFileSync(path.join(realRoot(), rel), "utf8");
        if (pattern.test(text)) found.push(rel.replace(/^src\//, ""));
      }
    };
    walk("src");
    // Studio pages set modes on their frames (`modes={{ theme: "dark" }}`, Studio Variables v2): the pages folder too.
    const pages = process.env.ZEN_STUDIO_PAGES_DIR || ".zen-studio/pages";
    if (fs.existsSync(path.join(realRoot(), pages))) {
      for (const entry of fs.readdirSync(path.join(realRoot(), pages), { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith(".zen.tsx")) continue;
        const rel = `${pages}/${entry.name}`;
        const text = drafts.get(rel)?.content ?? fs.readFileSync(path.join(realRoot(), rel), "utf8");
        if (pattern.test(text)) found.push(`page ${entry.name.replace(/\.zen\.tsx$/, "")}`);
      }
    }
    // A project's pages live in its own repo (project-repos.mjs): absolute folders, never drafted.
    for (const dir of projectPageDirs()) {
      let entries = [];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const entry of entries) {
        if (!entry.isFile() || !entry.name.endsWith(".zen.tsx")) continue;
        if (pattern.test(fs.readFileSync(path.join(dir, entry.name), "utf8"))) found.push(`page ${entry.name.replace(/\.zen\.tsx$/, "")}`);
      }
    }
    return found;
  }

  /**
   * One edit of one collection: { text, changed, label } (variables.mjs), checked against every collection and, for
   * a rename or a delete, against what reads the variable (other variables' aliases, code under src/).
   */
  function edit(rel, before, ops) {
    // A collection made now (createCollection on a file that does not exist yet) is not among the others.
    const texts = new Map(tokenFiles().filter((file) => file !== rel || before).map((file) => [file, file === rel ? before : textOf(file)]));
    const variables = variablesOf(texts);
    // A delete also asks about the variable's old names (code may still read --zen-<old>).
    const touched = ops.filter((op) => op?.op === "rename" || op?.op === "delete").flatMap((op) => [op.name, ...(op.op === "delete" ? variables.get(op.name)?.formerNames ?? [] : [])]);
    const code = touched.length ? codeReaders(touched) : new Map();
    const short = (file) => file.replace(/^src\//, "");
    const codeOf = (name) => { const found = code.get(name); return found ? [...new Set([...found.css, ...found.quoted])] : []; };
    const readers = (name) => [...new Set([...aliasReaders(variables, name), ...[name, ...(variables.get(name)?.formerNames ?? [])].flatMap(codeOf).map(short)])];
    const nameReaders = (name) => (code.get(name)?.quoted ?? []).map(short);
    if (rel === GLOBAL_COLORS && ops.some((op) => op?.op === "setValue" && op.mode === HIGH_CONTRAST_MODE)) {
      throw new VariableEditError("invalid", `${HIGH_CONTRAST_MODE} follows the Zen values (the high-contrast algorithm): change the Zen value`);
    }
    const collectionsNow = [...texts].map(([file, text]) => ({ file, name: readCollection(text).name }));
    if (ops[0]?.op === "createCollection" && (before || drafts.has(rel) || fs.existsSync(path.join(realRoot(), rel)))) throw new VariableEditError("conflict", `${rel} exists already`);
    if (ops[0]?.op === "deleteCollection") return deleteCollection(rel, before, ops[0], variables);
    const result = applyVariableOps(before, ops, { variables, readers, nameReaders, modeReaders, collections: collectionsNow, file: rel, fixed: isFixed(rel) });
    if (ops[0]?.op === "createCollection" && collectionFileOf(readCollection(result.text).name) !== rel) throw new VariableEditError("invalid", `${readCollection(result.text).name} is written to ${collectionFileOf(readCollection(result.text).name)}, not ${rel}`);
    return rel === GLOBAL_COLORS ? { ...result, text: withHighContrast(result.text, textOf(BASE_COLORS)) } : result;
  }

  /**
   * Delete collection (Figma's collection menu): a collection made in Zen Studio; its file goes at Save (the draft is "").
   * Another collection's alias to one of its variables refuses it (the build would lose the target); code reading one
   * asks first (`confirm`, then the op again with `force`), as Figma asks before it removes variables in use.
   */
  function deleteCollection(rel, before, op, variables) {
    const collection = readCollection(before);
    if (isFixed(rel)) throw new VariableEditError("invalid", `${collection.name} is one of the 11 Figma exports: code reads it by name`);
    const names = collection.tokens.map((token) => token.name);
    const own = new Set(names);
    const aliased = names.flatMap((name) => aliasReaders(variables, name).filter((reader) => !own.has(reader)).map((reader) => `${reader} → ${name}`));
    if (aliased.length) throw new VariableEditError("conflict", `${aliased.slice(0, 3).join(", ")}${aliased.length > 3 ? ` and ${aliased.length - 3} more` : ""}: another collection aliases its variables; change those first`);
    const code = names.length ? codeReaders(names) : new Map();
    const files = [...new Set(names.flatMap((name) => { const found = code.get(name); return found ? [...found.css, ...found.quoted] : []; }))].map((file) => file.replace(/^src\//, ""));
    if (files.length && op.force !== true) throw new VariableEditError("confirm", `${names.length} ${names.length === 1 ? "variable" : "variables"} of ${collection.name}, read by ${files.slice(0, 3).join(", ")}${files.length > 3 ? ` and ${files.length - 3} more` : ""}`);
    return { text: "", changed: names, label: `Delete collection ${collection.name}` };
  }

  const readBase = () => {
    try {
      const json = JSON.parse(fs.readFileSync(path.join(realRoot(), FIGMA_BASE), "utf8"));
      return json && typeof json.files === "object" ? json : null;
    } catch {
      return null;
    }
  };

  /** Before a save writes token sources: the texts they had, kept when no earlier save since the hand-over kept one
   *  (null: a collection made in Zen Studio, no file yet; Figma then gets Create collection). */
  function keepBase(prior) {
    if (!prior.size) return;
    const base = readBase() ?? { since: new Date().toISOString(), files: {} };
    let changed = false;
    for (const [rel, text] of prior) {
      if (rel in base.files) continue;
      base.files[rel] = text;
      changed = true;
    }
    if (!changed) return;
    fs.mkdirSync(path.dirname(path.join(realRoot(), FIGMA_BASE)), { recursive: true });
    fs.writeFileSync(path.join(realRoot(), FIGMA_BASE), `${JSON.stringify(base)}\n`);
  }

  /** What Figma does not have yet: the saved changes since the last hand-over, as the plugin's package. */
  function pending() {
    const base = readBase();
    if (!base) return { pkg: variablesPackage(new Map(), new Map()), since: null };
    const files = Object.keys(base.files).filter(isTokenSource);
    const onDisk = files.filter((rel) => fs.existsSync(path.join(realRoot(), rel)));
    return { pkg: variablesPackage(new Map(files.map((rel) => [rel, base.files[rel]])), new Map(onDisk.map((rel) => [rel, disk(rel)]))), since: base.since };
  }

  /** The person handed the package to Figma: what is saved now is what Figma has. */
  function handedOver() {
    fs.rmSync(path.join(realRoot(), FIGMA_BASE), { force: true });
  }

  /** After a save of token sources: the token build (tokens.css, generated.ts, catalog, native packages), then the check. */
  async function build() {
    const steps = [];
    for (const script of ["scripts/build-tokens.mjs", "scripts/build-native-tokens.mjs", "scripts/check-token-coverage.mjs"]) {
      const step = await run(realRoot(), script);
      steps.push(step);
      if (!step.ok) break;
    }
    return { ok: steps.every((step) => step.ok), steps };
  }

  return { draftCss, collections, edit, keepBase, pending, handedOver, build };
}
