import { BRAND_FIELDS, MAX_BRANDS, brandKeyFor, brandTheme, freeBrandName, type Project, type ProjectBrandColors, type ProjectTheme } from "../../../../tools/studio/project-theme.mjs";
import { updateProject } from "./projectStore";

/*
 * A project's brands (user, 2026-12-08: "cho phép đổi mode thêm brand cho dự án"): more modes of Base Colors (Project),
 * each its own colours over the project's other settings. The Variables window's mode actions land here (Add,
 * Duplicate, Rename, Delete mode, Show on the project's pages), and Project settings saves a brand's colours: every
 * change is the project's, in its store (IndexedDB, and the folder when the Studio server runs), never a token file.
 */

/** A brand's colours out of a theme. */
export const colorsOf = (theme: ProjectTheme): ProjectBrandColors => Object.fromEntries(BRAND_FIELDS.map((field) => [field, theme[field]])) as ProjectBrandColors;

/** Add mode (`from` undefined: a copy of the theme's brand, as Figma's new column copies the first) or Duplicate mode. */
export async function addBrand(project: Project, from?: string | null, name?: string): Promise<{ key: string; name: string }> {
  if ((project.brands?.length ?? 0) >= MAX_BRANDS) throw new Error(`A project holds up to ${MAX_BRANDS + 1} brands`);
  const key = brandKeyFor(project);
  const source = from === undefined ? null : from;
  const base = source === null ? project.brandName ?? project.name : project.brands?.find((each) => each.key === source)?.name ?? "Brand";
  const named = freeBrandName(project, name ?? (from === undefined ? `Brand ${(project.brands?.length ?? 0) + 2}` : `${base} copy`));
  await updateProject(project.id, { brands: [...(project.brands ?? []), { key, name: named, colors: colorsOf(brandTheme(project, source)) }] });
  return { key, name: named };
}

/** Rename mode: the theme's brand takes `brandName`, another brand its own name. Names stay one per column. */
export async function renameBrand(project: Project, key: string | null, to: string): Promise<string> {
  const name = to.trim().slice(0, 40);
  if (!name) throw new Error("A brand needs a name");
  const free = freeBrandName(project, name, key);
  if (key === null) await updateProject(project.id, { brandName: free === project.name ? undefined : free });
  else await updateProject(project.id, { brands: (project.brands ?? []).map((each) => (each.key === key ? { ...each, name: free } : each)) });
  return free;
}

/** Delete mode: a brand besides the theme's; the project's pages go back to the theme's brand if they showed it. A
 *  Screen that picked it keeps its modes={{ brand }} and draws the project's brand (no CSS answers that data-brand). */
export async function deleteBrand(project: Project, key: string): Promise<void> {
  const brands = (project.brands ?? []).filter((each) => each.key !== key);
  await updateProject(project.id, { brands, ...(project.brand === key ? { brand: undefined } : {}) });
}

/** The brand the project's pages show: `key` null is the theme's. */
export async function showBrand(project: Project, key: string | null): Promise<void> {
  await updateProject(project.id, { brand: key ?? undefined });
}
