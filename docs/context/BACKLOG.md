# Backlog and open items

Moved out of `HANDOFF.md` on 2026-09-29 (text unchanged). Since 2026-10-08 (user) a bug or gate finding is fixed at
once, in the change that met it; only questions for the user or designer and work too large for that change are added
here, one line each (priority + pointer), and mentioned in the report (Scope lock, `AGENTS.md`).
Read this file only when picking up work or logging a follow-up. Done, closed and duplicate entries move to
`BACKLOG-archive.md` (text unchanged).

Since 2026-10-25 (user, 2026-10-24 23:40: clear the BACKLOG once, then move on) this file holds only dev work. Items
that wait on the user and items for the next phase live in [`BACKLOG-user-and-later.md`](BACKLOG-user-and-later.md);
questions for the designer in [`QUESTIONS.md`](QUESTIONS.md). Code keeps its current behaviour until each is answered.

## Open items
- **P3 · Studio: a double-click on a ⌘-clicked Table cell text right after a data.ts write selects the Data-Row** (found 2026-12-16 by the gate, PR "selection marks 4 corners only"). Within ~1–2 s of a cell edit that writes `data.ts`, while the Table remounts, a double-click on another ⌘-selected cell text selects its Data-Row instead of editing it. Waiting ~3 s works. A probe showed the ⌘-click selection itself survives (one ~200 ms gap in its outline near 2 s). DA-08 now waits 2500 ms before its second ⌘-click. To fix: find what the remount changes for the double-click (`select/parts.ts` part paths, `SelectionLayer.tsx` press handling, the HMR remount in `hotData.ts`), then put DA-08's wait back to 600 ms.

## Backlog (plan before opening sessions)
The 2026-10-24 triage's entries are done and archived (`BACKLOG-archive.md`, "Archived 2026-10-24" and "2026-10-25")
or moved to `BACKLOG-user-and-later.md`.
