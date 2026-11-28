# The user's items and the later phase

Split out of `BACKLOG.md` on 2026-10-25 (user, 2026-10-24 23:40: clear the BACKLOG once, then move on). These items are
not dev work a session can pick up: the first list waits on the user, the second on the next phase. Entry text is
unchanged from `BACKLOG.md` unless a line says otherwise. Questions for the designer stay in
[`QUESTIONS.md`](QUESTIONS.md).

## For the user (Việc của anh/chị)
- **P2 · Refs to components' inner controls, for portable examples (P2b PR2, 2026-11-14):** with no DOM queries an
  example moves focus only to what a ref reaches. ListItem's ref is its `li` (not the row's button); Tag's Remove,
  EmptyState / InlineMessage / AlertBanner actions, ActionBar actions, TopNavigation's leading/trailing and
  AutocompleteField's Add take none; Rating has no `error`/`aria-invalid`. So Back focuses the group heading instead of
  the row, a removed tag's neighbour gets no focus… (plan §11 "PR2 as built"). PR3 (2026-11-19) adds: Slider's ref is
  its wrapper (not the range input), ColorSelector's swatches, FileUpload / UploaderFileItem buttons take none; Toggle
  has no width prop (232px fixed; examples wrap it in a Stack to fill or hug). PR5 (2026-11-19) adds: Breadcrumbs'
  crumbs, Table's row checkboxes and EmptyState's primary action take none (focus lands on a title or status line).
  PR4 (2026-11-19) adds: Tabs' tab buttons and Accordion's headers take none (Accordion's ref is its root). PR6
  (2026-11-19) adds: LineChart's ref is its wrapper (not the focusable plot); ProgressBar has no label width (Table's
  progress column passes a fixed-width label node, which drops `aria-valuetext`).
  PR7 (2026-11-19) adds: ChatMessage's ref is its root (not the bubble), ChatComposer's and AiChatField's are their form
  (not the textarea or the emoji, model and + buttons, so AiChatField's popovers anchor to the whole field),
  ChatConversationItem's is its `li`, and AiChatBubble's actions take none.
  New API (e.g. `actionRef` props): needs approval; until then examples use the nearest reachable target.
- **P2 · LICENSE.md is a draft: legal review before selling (2026-10-08):** drafted on PR #5 (Dizai Studio, Vietnam law, subscription, apps-not-kits, per company + member limit); a lawyer must review it and remove its "Draft" note. Was: package.json has no `license` field and the repo no
  LICENSE/EULA; needed before selling (legal text from the user).
- **P2 · Private registry: the user's steps, then Phase 6 (2026-10-08; rewritten 2026-10-25):** live since 2026-10-14
  (Podman on 51.79.205.10, DNS, HTTPS, `ZEN_REGISTRY_PUBLISH_KEY`, v0.3.0 published). Left, as copy-paste steps in
  [`docs/registry-setup.md`](../registry-setup.md) (Vietnamese runbook): SSH access from the user's Mac, the R2 bucket +
  `backup.env` + Podman redeploy (no backups exist yet), an uptime check, one real `npm login` (Google + licence key),
  and `npm deprecate` of npmjs `@zen-ds/react@0.1.0` and `@zen-ds/tokens@0.1.0`. Phase 6, a payment webhook: the user
  picked Polar (2026-10-25); built as a PocketBase hook (`tools/registry/pocketbase/pb_hooks`), the developer deploys it
  (runbook Bước 5: Polar products + webhook, `POLAR_WEBHOOK_SECRET`, `pbc pocketbase hooks push`).
- **P3 · Private registry: warn on shared license keys (2026-10-08; rewritten 2026-10-24):** the usage report per
  licence exists (5afe9ea2: developers, CI keys, IPs and installs per month; `usage-report.js` sorts by IP count). Left:
  a warning when one key goes far beyond its `seats`, and the package version of each install
  (`tools/registry/plugins/verdaccio-zen-license/index.js`). Decision (user): is the monthly report enough?
- **P3 · Builder Link folder: the permission prompt of a real folder is untested (2026-10-06, GĐ2 M4):**
  `npm run studio:build-check` covers link, write, Trash (trash/ copy), Restore and the reconnect after a reload through
  an OPFS folder, which the browser always grants; a folder the person picks is usually "prompt" after a reload, so the
  Reconnect button path (`mirrors.ts` reconnectFolder → requestPermission) needs one check by hand in Chromium.
  (2026-10-25: about 2 minutes, optional; close the line if the user skips it.)
- **P2 · Vue: 13 folders in no wave (2026-11-29, asked through the supervisor):** the plan's waves cover the 61 folders
  of 2026-10-03 (W3 adds ChipGroup). Folders made since have no Vue wave, about 50 components: Calendar (12), Schedule
  (9), Timeline (8), PropertyField (7), SheetTable (4), Voice (2), BadgeStatus, ColorPicker, ColorSwatch, CurvePreview,
  DashboardHeader, Shape, SliderField. A W4 before publishing `@zen-ds/vue`, or publish after W3 without them? Until
  then the Code view shows their snippets as React only.

## Later phase (Giai đoạn sau)
- **Studio collaboration with other accounts — started (user 2026-11-22 approved GĐ 1–3; 2026-11-28 "làm đi"):** plan
  `docs/research/studio-collaboration-plan-2026-11-07.md`. §3 answered 2026-11-22: one editor per page with a soft lock
  (GĐ 1–3), PocketBase cloud + `studio.dizai.studio`, only licence holders / seats (Polar) sign in. GĐ 1 (host + Share
  with PocketBase roles) → GĐ 2 (cloud `PageMirror`) → GĐ 3 (realtime + soft lock), one PR each, in progress on branch
  `zen/feat/studio-collab-g1-20261128` (session "dark mode Play"). Sessions never deploy, push hooks or rules to the live
  PocketBase, or touch Polar, DNS or secrets: a developer deploys (runbook in the PR). GĐ 4 (team comments) and GĐ 5 (CRDT
  multiplayer) are not approved.
- **Code view in other languages — started (user, 2026-11-12: "Code view: HTML/CSS"; on hold since 2026-10-08):**
  order HTML/CSS → Vue → Swift → Flutter → Svelte. Plan `docs/research/code-languages-plan-2026-10-03.md`, phases
  P1–P9, each approved on its own; P1 + P2 approved. §8 answered 2026-11-12: web strategy A (native Vue/Svelte on the
  shared CSS), the dropdown lists all six with honest states, example snippets become the render's source (P2b).
  Examples get every language too (user, 2026-10-03). P1 (picker, status manifest, not-ready state, parser; PR #398)
  and P2 (HTML + CSS: 26 components ready, 34/34 parity, CSS contract) built 2026-11-13 (plan §9–§10). P2b (portable
  example snippets) done 2026-11-19: seven slices #400–#410, all 505 examples are `*.example.tsx` files, baseline 0,
  `examples/portable-subset` an error (plan §11). P3 (Vue)
  approved 2026-11-22 ("Làm codeview"), built (plan §12): web core `src/core` + parity harness (`vue:parity`, `vue:check`
  in CI) + W1 39/39 in `platforms/vue` + the Vue emitter in the Code view. Next by the plan: P4 (Vue W2 then W3; MetricCard
  and ToggleListItem wait there). Publishing `@zen-ds/vue` (private, no build yet) waits for the user. P4–P9 wait for
  approval.
- **ListItem Value in Figma — decided, not built (user, 2026-10-23: "not now"; 2026-10-13: "code first"):** code has
  `value` · `valueCaption` · `valueTone` (a right-aligned two-line amount, CHANGELOG 0.4.0 Added); Figma List-Item keeps
  the hand-built text stack in the Trailing slot. A `.Primitives/List-Item/…/Value` in `9nZv4uW2…` waits until the user
  asks for it.
- **P3 · Figma screens older than the 2026-10-24 rules (the designer's file; audit warnings; user 2026-10-25: "sẽ làm
  sau"):** ◇ Master-Layout · Example › B1 · Column has a 280 Search in Trailing-Slots (`search/toolbar-width`);
  ◆ HR-Platform has 6 Paid / Unpaid Badges and Master-Layout Example › B4 · Column a Draft Badge with Leading-Icon off
  (`badge/status-priority-icon`). Update them in Figma, or keep them with the user's OK. (The Metric-Card Dock-Icon
  warnings on E2, F1, F2 left with the audit check on 2026-10-25.)
