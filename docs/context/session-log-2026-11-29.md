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
