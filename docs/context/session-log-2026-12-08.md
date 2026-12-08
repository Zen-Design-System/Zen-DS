# Session log 2026-12-08

## Studio: one git repo per project (session "Repo riêng cho mỗi dự án")

- User: "Mỗi dự án nên có repo riêng" → AskUserQuestion: Studio projects; outside Zen-DS; local git first (no GitHub
  token/push); Studio files + runnable app. Spec `docs/research/studio-project-repos-2026-12-08.md`.
- New: `tools/studio/project-repos.mjs` (routes `/pages*` and `/projects*` to Drafts or a project repo, moves pages
  between them, carries photos, migrates `.zen-studio/projects/`, projects root + settings), `project-git.mjs`
  (init, debounced commits, author fallback), `project-app.mjs` (Vite app from `compileReact`), selftest 59 checks
  (in `studio:selftest`); `ProjectsFolder.tsx` on Projects home (folder line + Change folder dialog);
  `GET/POST /projects/root`. `pagesFolder` / `projectsFolder` take `trashDir`; variables-host scans repo pages too.
- Fixed on the way: `compile.mjs` declared `setHistory` for multi-Screen pages without navigation (TS6133 under
  noUnusedLocals); check added to compile.selftest (100).
- Checked: the user's three real projects (copied into the worktree) migrated on a private server (:5187, settings
  via `ZEN_STUDIO_SETTINGS`): 3 repos, 5 pages, fonts, one import commit each; a page write committed
  "Studio: edit Untitled page 3" with the regenerated `src/pages/*.tsx`; the generated apps type-check against the
  library; Projects home walk 1512/390, light/dark, Change folder error shown.
- Gate 1: E2E 484/485, FW-312 broken: it rewrites a page file in Drafts from outside while Studio kept it in a
  project repo, and `list()` preferred the repo's older copy. Fixed: a page in two places shows its newest copy and
  the next save leaves one (selftest 64); `--rows=FW-311,FW-312` 2/2. Gate 2: shard 3 hit its 40-min limit and
  PT-64/FW-295–297 "the Studio did not open" under two parallel gates (load); `--failed` rerun: PASS, E2E 485/485.
- The real migration runs the first time the user's main dev server starts after merge.
