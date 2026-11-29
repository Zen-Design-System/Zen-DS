# Session log — 2026-11-29

## Giám sát: the gate runs the Studio self-tests for component edits (XS)

- Why: #442 (Vue W2) moved component logic into `model.ts` files. `npm run studio:selftest` then failed on main
  (palette.selftest read the old files; part-props-build --check would have dropped MetricCard→Card.spacing and
  Segmented→SegmentedItem.disabled). The gate skipped the self-tests because no Studio file changed, and CI does not
  run them. #443 fixed the tests; the user approved widening the gate (2026-11-29).
- Change: `tools/qa/run.mjs` counts a component source (`uiKind === "component"`) as Studio scope.
- Checked: `node tools/qa/selftest.mjs` 43/43; the scope predicate on 8 sample paths (component tsx/ts/css in, stories,
  examples and tokens out).
