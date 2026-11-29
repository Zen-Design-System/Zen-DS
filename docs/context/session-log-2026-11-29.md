# Session log 2026-11-29

## Studio selftest after Vue W2 (tier S, branch zen/fix/vue-w2-studio-selftest-20261129)

The supervisor found that `npm run studio:selftest` failed on main after #442. The gate runs that suite only when Studio
files change, and CI does not run it at all.
- **Palette selftest:** Accordion's content class moved to `Accordion/model.ts`, so the selftest now reads that file too.
  The MAX_ACTIONS check now looks for `TOP_NAVIGATION_MAX_ACTIONS = 3` in `TopNavigation/model.ts`.
- **Part props:** two props were no longer passed through in a form the generator recognises, which would have dropped
  MetricCard → Card.spacing and Segmented → SegmentedItem.disabled from the Inspector. They are passed through again:
  - MetricCard passes `spacing ?? defaultSpacing`; the model now returns only the default.
  - Segmented passes `disabled || segmentedOptionDisabled(option)`; the helper now reads only the option.
  - Vue does the same. `partProps.generated.ts` is unchanged.
- **Checks:** these pass: `studio:selftest`, `tsc`, `vue:check` and `guidelines:check`.

## Giám sát: the gate runs the Studio self-tests for component edits (XS)

- Why: #442 (Vue W2) moved component logic into `model.ts` files. `npm run studio:selftest` then failed on main
  (palette.selftest read the old files; part-props-build --check would have dropped MetricCard→Card.spacing and
  Segmented→SegmentedItem.disabled). The gate skipped the self-tests because no Studio file changed, and CI does not
  run them. #443 fixed the tests; the user approved widening the gate (2026-11-29).
- Change: `tools/qa/run.mjs` counts a component source (`uiKind === "component"`) as Studio scope.
- Checked: `node tools/qa/selftest.mjs` 43/43; the scope predicate on 8 sample paths (component tsx/ts/css in, stories,
  examples and tokens out).

## GitHub Pages trial link (tier M, branch zen/ci/github-pages-preview-20261129)

User via Giám sát (11-29): a trial link for the docs and Zen Studio on GitHub Pages, rebuilt after every merge to main.
- `.github/workflows/pages.yml`: push to main + workflow_dispatch, concurrency `pages` (no cancel mid-deploy), pages
  write + id-token write + contents read; checkout v7.0.1, setup-node v7.1.0, upload-pages-artifact v5.0.0,
  deploy-pages v5.0.1, all pinned by SHA. One build step, `node tools/pages/build.mjs --base=/Zen-DS/`.
- `tools/pages/build.mjs` (`npm run pages:build`): runs `vite build` twice into `dist-pages/`.
  - Docs at `/Zen-DS/` with `VITE_ZEN_UI=classic` (`src/main.tsx` pickUi).
  - Studio at `/Zen-DS/studio/`.
  - Writes `404.html`: a path under the Studio, or `studio.html`, goes to the Studio; any other path goes to the docs. The query and hash are kept, and it never redirects to its own address.
  - Build time ~4 s, site 72 MB.
- Routing: PlatformApp, StudioApp and activeProject write `?page=` on the current `pathname`, so they already work under
  any base; nothing to change at PlatformApp.tsx:323.
  - The built HTML, CSS, fonts, images and pathkit's wasm all load from `/Zen-DS/…`.
  - `/docs/…` strings are `import.meta.glob` keys, not URLs.
  - `/ai-ui/*` and `/__zen-studio` are dev-server endpoints that a build already skips or handles as "off".
- Studio, the safe choice: no seat door (HOSTED off: with the collections missing it would show "Zen Studio isn't ready yet" to everyone).
  - `VITE_STUDIO_SHARING=off` (`collab/collabStore.ts` SHARING): refreshCollab sets "unavailable" without a request, and the top bar has no Share.
  - Open on phone now shows on the dev server only (`OpenOnPhone`, top bar and Play), since a build has no Studio server to hand the page to.
- Sign-in: AuthGate unchanged.
  - The live PocketBase answers CORS `*` for `https://zen-design-system.github.io` (preflight on /api/realtime: 204), and Google is enabled.
  - The SDK's redirect_uri is the instance's own `/api/oauth2-redirect`, so the popup flow does not depend on the page's origin. Read-only probes only.
- Checks:
  - Playwright (GO 14:08) on `vite preview` under /Zen-DS/ plus a GitHub Pages stand-in (missing paths answer 404.html with 404): 14/14.
    - Docs: `?page=button` and the nav stay on /Zen-DS/, and Back works.
    - The Studio renders at /Zen-DS/studio/ with no Share, no Open on phone and no request to `studio_*`.
    - No failed asset and no page error.
    - The 4 deep or old paths land on their app.
    - In docs and Studio, the Google popup opens with the instance's redirect_uri (closed right away, no sign-in).
  - tsc, studio:selftest, usage:check and style:check pass.
  - Gate `--isolated --files=… --pages=overviews,button,app-shell` (scoped, as Giám sát agreed, since PlatformApp did not change).
    - Static, audit 1512/390/320 (0 errors), dark and behaviour pass.
    - Studio E2E ran on a loaded machine (load ~7): I-38 and B-02 timed out, and 112 rows were not run (shards 1–2 hit their 30-min budget).
    - Re-runs: I-38 and B-02 alone with --no-retry, 2/2; the 112 rows, 112/112 with no retry.
