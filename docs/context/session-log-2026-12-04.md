# Session log 2026-12-04

## Docs "On this page": title aligned with its rows (Bug, XS)

User, with a screenshot: "Chỗ align ON THIS PAGE và Tomato chưa ngay". `PlatformOnThisPage` (PlatformReference.tsx)
wrapped the title in `<Box padding="xs">`, so it sat 8px right of the rows. It now takes `paddingY="xs"`: the same space
above and below, and no inset.
