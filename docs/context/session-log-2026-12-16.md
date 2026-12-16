# Session log 2026-12-16

## Studio: the chrome opens Dark by default (S)

User: "mặc định studio UI luôn là dark nha".
- store.ts: `chromeTheme` defaults to "dark". New `chromeThemePicked` (types.ts), set by `setStudioTheme` (Zen Studio
  menu, Quick actions). Only a picked mode is read back from the saved prefs: every browser saved "light" before,
  picked or not (as the 272 px Pages width in `savedPanels`).
- The frames' Mode (`preview.theme`) is untouched: Light.
- E2E: `studioContext` pins a picked Light for the rows (they were written for Light chrome); `chrome: null` leaves the
  default. New row S-15: a new browser opens Dark, a browser that saved Light without picking opens Dark, a picked
  Light stays after a reload.

## Micro-interactions in Studio and the docs (tier S)

User asked (12-16) to carry the micro-interactions (batches A–E, #476/#479/#489) into Studio and the docs.

- Studio Prototype: `ProtoEasing` gains `spring` (protoModel.ts, PrototypePanel.tsx label "Spring"); Play already
  reads `--zen-motion-ease-<easing>`. `tools/studio/figma-proto.mjs` EASINGS gains `spring: [0.2, 0, 0, 1.24]`, so the
  push writes the curve and the pull reads Figma's float32 back (rounded to 3 places) as Spring, not Emphasized.
  Selftests: protoModel 67, figma-push 536 (+1 Spring round trip).
- Docs: `motion` map in `tools/usage-guard/guidelines.source.mjs` (14 components, rows = when → motion with tokens),
  rendered as `## Motion` in docs/guidelines/*.md and as `ComponentMotion` (PlatformReference.tsx) on the component
  pages after Keyboard and in the Studio board's Docs frame (`hasComponentReference` counts it).
- Figma side (12-14, not in git by the user's rule): prototype connections on 22 Zen library sets; the user publishes the library.
- Checks: tsc, studio:selftest, usage:selftest, mcp:selftest, ai-kit:check, style:check, guidelines:check green.
