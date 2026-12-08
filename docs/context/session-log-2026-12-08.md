# Session log 2026-12-08

## Harness: ListItem only for repeated list data (S)

User: "bổ sung rule cho harness cho List Item. List Item chỉ dùng cho dữ liệu danh sách lặp lại, không tái sử dụng cho
các chủ đích dùng element đơn lẻ".

- `list-item/repeated-data-only` (warn, allow `lone-list-item`) in `check-usage.mjs`, `loneListItemFinding` on
  `cardTree`: reports a ListItem that is not mapped (`count === 1`, no repeating ancestor), has no `List` ancestor and
  has fewer than two rows beside it (ListItem / ToggleListItem siblings, or a mapped sibling) in the same children or
  prop. A component's root row (`function Row() { return <ListItem/> }`) is not judged: it is the row a list maps.
- Fixtures: two `expect:` cases in `bad.tsx` (row as a Card's profile header, the only line of a BottomSheet); two
  clean cases in `good.tsx` (mapped rows in a List, mapped rows in a Stack).
- Guidelines: list-item avoid/do/don't name the rule; card's avoid said "A single line of content → ListItem", now
  "→ Text in the layout (ListItem only for rows of repeated data inside a List)".
- Checks: `usage:selftest` ✓ (265 rules), `usage:check` ✓ (1055 files, 0 findings: nothing in the repo misuses it yet),
  `guidelines:check` ✓, `mcp:selftest` ✓. `npm run qa` had no UI edits to check (tooling only).
