# Session log 2026-12-13

## Studio: Brand in the Page panel (S)

User, with a screenshot of the Page panel (Project · Variables · Local styles · Preview modes): "ý là phần switch
nhanh ở thanh pros bên phải giống figma".
- PagePanel.tsx: `PageBrand`, a Brand select under Project for a page whose project uses its theme. Picking saves
  `project.brand` (`showBrand`, as General › Brand and Variables › Show on the project's pages); its + Add brand adds one
  (`addBrand`). Off for viewers and shared projects.
- E2E FW-323: Sunset → project.json brand b2 + canvas data-brand · + Add brand · back to the project's brand.
