# Session log 2026-12-16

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
