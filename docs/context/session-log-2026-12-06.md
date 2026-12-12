# Session log 2026-12-06

## TopNavigation: light line under a glass bar in Play (Bug, S)

User, with a Play screenshot (liquid-glass bar on a pink gradient Screen): "xuất hiện lằn trắng dưới top navigation dù
trong thiết kế không có khi chạy prototype". In Play the bar is scroll-linked: its `::before` paints
`--zen-top-nav-fill` over a box with a transparent 1px `border-bottom` (the rule the opaque types colour once content
runs under). A gradient fill's origin was the padding box, so the image repeated into the border strip and its top stop
(Surface/Alt at 80%, near white) drew the line. On the canvas the bar is not scroll-linked, so no `::before`.

- `top-navigation.css`: `background: var(--zen-top-nav-fill) border-box` on that layer. Vue draws with the same CSS.
- `tests/interaction/navigation.test.tsx`: a liquid-glass bar with `scrollRef` keeps its 1px rule and paints the
  gradient from the border box (fails without the fix: `padding-box`).
- Also seen today, not reproduced yet (asked the user): Bottom Navigation "Không tắt được label" (an E2E row switching
  Show labels off on a Floating bar passes) and the Fill › Gradient bar "lỗi" (FW-181/182 pass).
