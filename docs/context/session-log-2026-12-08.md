# Session log 2026-12-08

## Studio: Variables without a server + several brands per project (Bug, M)

User: "không load được variables" (on the trial link) and "cho phép đổi mode thêm brand cho dự án". AskUserQuestion
answers: the trial link; several brands per project; the brand switches for the whole project and per Screen.

- Variables without the Studio server: `readVariables()` read `/variables` only, so the GitHub Pages build (no server)
  showed "The Studio server did not answer". Without a dev server it now reads `tokens/source/figma/*.json` through
  `import.meta.glob` (lazy chunks, loaded when the window opens) with the server's own `readCollection` and order
  (`scripts/token-sources.mjs`, split out of token-outputs.mjs: no Node imports). Zen's collections are read-only there
  (the footer says so); a project's brands still change.
- Brands (tools/studio/project-theme.mjs): `project.brands` = [{ key, name, colors: { primary, neutral, status, chart } }],
  `brandName` (the theme's brand, the project's name by default), `brand` (the one its pages show). data-brand
  `p-<id>` for the theme's, `p-<id>--<key>` for the others (a project id never holds "--"). `projectCss` writes every
  brand's mode (fonts once); theme.css, the Studio's sheet and Open on phone use it.
- Variables › Base Colors (Project) in a project: one column per brand. Add / Duplicate / Rename / Delete mode and
  "Show on the project's pages" go through the project store (project/projectBrands.ts), never a token file; the shown
  brand has a check. A value cell opens Project settings on that brand: the Color tab edits its colours, the other
  tabs the project's. Project settings › General › Brand picks the shown brand too.
- A Screen's brand: Screen › Apply variable mode lists the project's brands (VariableModesPicker `brands`), writing
  modes={{ brand }}. The colour tokens resolve where data-theme sits, so a Screen with a brand and no theme of its own
  takes its parent's data-theme (runtime.tsx useInheritedTheme, kept in step by a MutationObserver). Only Screens offer
  it: Stack / Grid / Box would need the same in the library. figma-push leaves project brands out of a frame's modes
  (Figma gets projects' modes in a later phase).
- Checks: project-theme selftest 2155 (brands block), studio:selftest, tsc, tokens:check, build; studio:build-check 25 ok (two new steps: Variables read-only, a project brand without the server); gate PASS (Studio E2E 485 works); E2E FW-318 (Variables
  brands) and FW-319 (a Screen's brand).
- Routed to the Timeline session (user wants idle sessions used): drawn frame in a Screen offers Fill without auto
  layout and jumps size; a free frame in a Screen does not move.
