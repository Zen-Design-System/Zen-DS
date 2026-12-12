// The Figma token collections' files and their build order (tokens/source/figma). Shared by the token build
// (token-outputs.mjs) and the browser: the Studio's Variables window reads the same files where there is no Studio
// server (the GitHub Pages trial, api.ts readVariables). No Node imports.

/** The 11 Figma JSON exports in tokens/source/figma and the slug each is built under. */
export const SOURCE_FILES = [
  ["global-colors.json", "global-colors"],
  ["global-dimensions.json", "global-dimensions"],
  ["base-colors-project.json", "base-colors-project"],
  ["mode-colors-semantic.json", "mode-colors-semantic"],
  ["component-theme.json", "component-colors-theme"],
  ["component-size.json", "component-size"],
  ["spacing.json", "spacing"],
  ["corner-radius.json", "corner-radius"],
  ["emphasis-level.json", "emphasis-level"],
  ["breakpoint-grids.json", "breakpoint-grids"],
  ["typography-configuration.json", "typography-configuration"],
];

/**
 * The collections of a tokens/source/figma listing (file names) and their slugs: the 11 Figma exports first, in their
 * order, then the collections made in Zen Studio (Studio Variables, user 2026-10-23: "chỉ một mode (:root)"), by file
 * name, each under its file name.
 */
export function sourceFiles(names) {
  const known = new Set(SOURCE_FILES.map(([file]) => file));
  const created = [...new Set(names)].filter((name) => /^[a-z0-9-]+\.json$/.test(name) && !known.has(name)).sort();
  return [...SOURCE_FILES, ...created.map((file) => [file, file.replace(/\.json$/, "")])];
}
/** A collection made in Zen Studio (not one of the 11 Figma exports): one mode, declared on :root. */
export const isCreatedSlug = (slug) => !SOURCE_FILES.some(([, known]) => known === slug);
