# Code view in other languages: Vue, Svelte, HTML, Swift, Flutter (plan, 2026-10-03)

Status: **P1 and P2 approved (user, 2026-11-12: "Code view: HTML/CSS"); §8 answered the same day.** P1 (the Code view
base) and P2 (HTML + CSS) are built: see §9–§10. **P2b is done** (started 2026-11-13 with the user's three choices,
seven slices #400–#410 merged by 2026-11-19: 505/505 examples are files, the gate is closed; §11). **P3 (Vue: web core,
W1, parity harness, emitter) approved 2026-11-22 (user: "Làm codeview")**, built (§12: three PRs). **P4 (Vue W2, W3)
approved 2026-11-28 (user, through the supervisor: "Làm luôn")**: W2 built (§13), W3 next. P5–P9 still need their own
approval (Scope lock).

## 1. Where we are

- **Code view.** `src/platform/PlatformCode.tsx` lists React · Vue · Svelte · HTML · Swift · Flutter. Any language other
  than React prints a two-line `// <Language> — Coming Soon` comment, and Copy copies that comment. In Zen Studio,
  `PlatformCode` hands the code to `studio.renderCode` (`CodeView`, tsx) and shows no language picker. The Code tab's
  Snippet (`studio/inspector/CodePanel.tsx`) has no picker either.
- **Snippets.** There are 44 playground snippets (`<PlatformCode code=…>`), built as template strings from the
  playground's state, mostly in `PlatformExamples.tsx` and `appLayer/*`. There are also 306 example `code:` strings in
  `src/platform/examples/pages/*.tsx`. Those are app code with hooks, handlers and `.map`.
- **What each language already has:**

  | Language | Exists today |
  | --- | --- |
  | HTML + CSS | `dist/styles.css` + `reset.css`. Every component renders `zen-*` classes and `data-*` attributes. `ZenProvider` modes are attributes on `<html>`: `data-theme`, `data-brand`, `data-component-theme`, `data-density`, `data-radius`, `data-emphasis`, `data-breakpoint`, `data-typography`. Icons are inline SVG built from the generated path data. So markup plus CSS already looks right without React. Only the behaviour is missing. |
  | Vue / Svelte | Nothing. |
  | Swift | `platforms/swift` (`ZenTokens`: tokens, text styles, mode resolver, parity vectors). It has never been compiled. Swift 6.0.3 is installed on this Mac. No shadows, no components. |
  | Flutter | `platforms/flutter` (`zen_tokens`). It has never been compiled. The Flutter SDK is **not installed** here. No shadows, no components. |

- **How interactive the components are.** This is a rough count of hooks and listeners in each component's `.tsx`:

  | Group | Count | Components |
  | --- | --- | --- |
  | Stateless | 23 | AlertBanner, Avatar, Badge, Button, ColorSelector, Divider, DockIcon, EmptyState, FileIcon, Icon, InlineMessage, Layout, Link, ListItem, MetricWidget, Motion, PageHeader, Portal, Progress, Skeleton, Stepper, Text, VisuallyHidden |
  | Light (some state or keyboard) | 24 | Accordion, ActionBar, AiChat, BottomNavigation, BottomSheet, Breadcrumbs, Card, Checkbox, DescriptionList, Flag, Image, Pagination, Provider, RadioButton, Rating, Search, Segmented, SidePanel, Slider, Tabs, Tag, Toggle, TopNavigation, Uploader |
  | Heavy (overlays, focus management, editors) | 14 | AppShell, Chart, Chat, Chip, DatePicker, Dialog, Form, Input, Menu, Popover, Sidebar, Table, Toast, Tooltip |

## 2. Principles

1. **React stays the reference.** A language shows real code for a component only when that component's port exists
   and passes the parity gate. API names stay the same on every platform (skill `zen-ds-port-platform` §3). Ports
   never invent props.
2. **One CSS contract for the web.** Vue, Svelte and HTML render the same markup and classes as React. The visuals
   then come from the same `styles.css`, and a DOM diff checks parity mechanically instead of by eye.
3. **Every snippet compiles.** Every snippet the docs show must type-check in its own language, the way the React
   snippets are TSX today.
4. **Honest UI.** When a language is not ready for a component, the code area says so in visible text and points to
   what works today (HTML markup or React). It never shows a "Coming Soon" comment dressed as code, and it never shows
   a dead option.
5. **Generated, not written six times.** One source (the React snippet) feeds an emitter for each language.

## 3. Architecture

### A. Snippet model and emitters (`src/platform/code/`)

- Parse the React snippet with `@babel/parser`. It is already a dependency. The docs load it lazily, only when someone
  picks a language other than React.
- The parse yields a neutral tree:
  - `imports`
  - elements `{ component, props, children }`, where a prop is one of: string, number, boolean, enum, icon name, node,
    handler or expression.
- There is one emitter per language: `vue.ts`, `svelte.ts`, `swift.ts`, `dart.ts`. Each emitter reads the port's
  mapping manifest. For every component the manifest gives:
  - the package import
  - the component's name
  - how children, the label, slots, events and the controlled value map
- When a snippet holds anything the emitter cannot map, that language reports "not translatable" for the snippet. A
  half-translated snippet is never shown.
- HTML is not an emitter. It comes from the rendered specimen (B).
- Here is what the emitters would produce. The real API is whatever each port defines:

  ```text
  React    <Button level="primary" size="sm" startIcon="icon-check-line">Button</Button>
  Vue 3    <Button level="primary" size="sm" start-icon="icon-check-line">Button</Button>
  Svelte 5 <Button level="primary" size="sm" startIcon="icon-check-line">Button</Button>
  SwiftUI  ZenButton("Button", level: .primary, size: .sm, startIcon: .iconCheckLine)
  Flutter  ZenButton(label: 'Button', level: ZenButtonLevel.primary, size: ZenButtonSize.sm, startIcon: ZenIcons.iconCheckLine)
  ```

  Events map like this: `onClick` becomes `@click` (Vue), `onclick` (Svelte), an `action:` closure (SwiftUI) and
  `onPressed` (Flutter). A controlled `value` + `onChange` pair becomes `v-model`, `bind:value`, a `Binding`, and
  `value` + `onChanged`.

### B. HTML + CSS

- **Source.** The snippet is the live specimen's DOM (the playground preview row), cleaned up:
  - `data-zen-src` is removed.
  - React ids become stable, readable ids, and the `aria-labelledby` / `aria-controls` pairs that point at them are
    kept.
  - The markup is pretty-printed.
  - Icons stay inline SVG. Another option is to publish `dist/icons/sprite.svg` and emit `<use href>` (decision
    later).
- **Header.** The snippet starts with `<link rel="stylesheet" href="…/styles.css">` and shows the mode attributes on
  `<html>`.
- **Interactive components.** HTML shows the markup of the current state, plus a visible note: "Opening, closing and
  keyboard need JavaScript: use React (or the Vue/Svelte package when it is ready)."
- **The CSS contract.** Once HTML snippets ship, class names become public API. A generated
  `docs/css-contract.json` lists, for each component, the classes, `data-*` attributes and custom properties its
  markup uses. A check fails when one of them disappears without a CHANGELOG `Breaking (markup)` line.

### C. Web ports: Vue 3 and Svelte 5 (`platforms/vue`, `platforms/svelte`)

- **Packages.** `@zen/design-system-vue` and `@zen/design-system-svelte`. Each takes `@zen/design-system` as a peer
  dependency for `styles.css`, the tokens and the icon data.
- **A framework-free core.** The pure logic React uses moves to `src/core/`, so the ports import it instead of copying
  it:
  - labels (`resolveZenLabels`)
  - `layoutSizing`
  - DatePicker date math
  - formatters
  - keyboard maps
  - positioning

  Each move is a refactor, and the visual diff must show 0 changed panels.
- **Parity gates.** These are the "done" bar for each component:
  1. **DOM parity.** Take a prop matrix: the enum props from `api.generated.json` × the playground defaults. Render it
     with `react-dom/server` and with the port's SSR renderer. The normalised HTML must be identical.
  2. **Behaviour.** The component's `tests/interaction` cases are ported with Testing Library for Vue and for Svelte.
  3. **Types.** Every emitted playground snippet compiles (`vue-tsc` / `svelte-check`) in a generated fixture project.
- **Waves.**
  1. W1: the 23 stateless components.
  2. W2: the 24 light ones.
  3. W3: the 14 heavy ones, Popover first, because Menu, Select, DatePicker, Tooltip and Chip build on it.

### D. Native ports: SwiftUI and Flutter (`platforms/swift`, `platforms/flutter`)

- **Step 0.** Compile and test the token packages. `swift test` runs on this Mac. Flutter needs the SDK (install it,
  or use CI). Then add effects (shadows) to `scripts/build-native-tokens.mjs`.
- **Components.** CSS cannot be reused here, so each component is a full port following `zen-ds-port-platform`. Parity
  has two parts:
  - a token table per state (React computed value vs the port's token)
  - snapshot or golden images, compared with the web screenshot of the same props (`zen-ux-reviewer`)
- **Phone set first.** That is what the mobile pages use: Button and IconButton, the Input family, Toggle, Checkbox,
  Radio, Segmented, Chip, List and ListItem, Avatar, Badge, Tag, TopNavigation, BottomNavigation, BottomSheet, Toast,
  Dialog, Tabs, Card, EmptyState, Skeleton and Progress. The desktop-only components (Sidebar, AppShell, Table,
  SidePanel, DatePicker range, Chart) come later, or never.
- **Snippet gate.** The emitted snippets build: `swift build` of a generated file, and `flutter analyze`.

### E. The Code view UI (classic and Studio)

- **One picker for both.** The classic `PlatformCode` and the Studio Code tab Snippet share it.
  - The choice is remembered per viewer in `localStorage` (inside try/catch).
  - The choice also goes in the URL (`?code=vue`), so a link opens with it.
- **Status per component.** A generated `src/platform/code-languages.generated.json` (from the port packages and the
  parity results) gives each language one of three states: ready · markup only (HTML on interactive components) · not
  yet.
- **Not ready.** The code area shows a short message, for example: "Vue isn't available for DatePicker yet. HTML
  markup and React are." It links to the Languages matrix. Copy is hidden in that state.
- **One highlighter.** The classic regex `highlightCode` is replaced by `studio/code/tokenize.ts`, which gains `html`,
  `vue`, `svelte`, `swift` and `dart` scanners.
- **Install per language:**
  - `npm i @zen/design-system-vue`
  - the Swift Package URL
  - `pubspec.yaml`
- **A "Languages" overview page.** It shows the generated component × language matrix.

### F. AI and docs

- `docs/api/<component>.md`, `AGENTS.consumer.md` and `llms.txt` get per-language usage blocks from the same
  emitters. The MCP `get_component` tool takes a language.
- The usage-guard harness reads TSX only. Equivalent rules for Vue and Svelte go to the Backlog.

## 4. Examples get every language too (user direction, 2026-10-03)

The user asked for examples to have every language, like the playgrounds. Examples are the code people copy most:
real screens with state, lists and actions. Without them, a language is only half useful.

**The survey** (`@babel/parser` over every `code:` in `src/platform/examples/pages/*.tsx`, 2026-10-03) found 310
snippets in 55 files. They are 17 lines at the median, 27 at p90 and 43 at most. Only **11 are pure JSX**. The rest
use:

| Feature | Snippets | Share |
| --- | --- | --- |
| an event handler (`on…={…}`) | 260 | 84% |
| a conditional (`&&` or a ternary) | 171 | 55% |
| `.map` | 119 | 38% |
| a formatter (`formatDate`, `formatMoney`, `plural`, `initials`…) | 94 | 30% |
| the shared demo data (`people`, `invoices`, `tasks`, `files`, `leaveRequests`) | 83 | 27% |
| a Zen or platform hook (`useFormState`, `useToast`, `usePhoneScreen`…) | 69 | 22% |
| `useState` | 63 | 20% |
| other React hooks | 55 | 18% |
| `.filter` / `.sort` / `.find` | 30 | 10% |

Most snippets are **excerpts**: they call handlers and state (`setDialog`, `duplicate`) that are declared elsewhere.
Today the React snippet is a hand-written string beside `render`, so it can drift from what renders, and nothing
compiles it.

So "translate only the pure-JSX examples" would cover about 4%. Examples need their own track:

1. **Portable snippets.** Each example snippet becomes a small, complete component: state + handlers + JSX, no free
   variables. People can copy it, and it can be compiled.
   - Platform-only helpers (`usePhoneScreen`, `PlatformPhone`, `DemoFieldDialog`) leave the snippets.
   - A compile gate type-checks every React snippet in a generated fixture project. Drift then shows up as an error.
   - Optional, stronger: the snippet becomes the source of the render, as a real `*.example.tsx` file shown with
     `?raw`. Then snippet and render cannot differ. It is a larger refactor of examples that were rebuilt only days
     ago.
2. **A portable React subset**, which the translator understands and a lint rule enforces on example snippets:

   | React | Vue 3 | Svelte 5 | SwiftUI | Flutter |
   | --- | --- | --- | --- | --- |
   | `useState` | `ref` | `$state` | `@State` | a field + `setState` |
   | `&&`, ternary | `v-if` / `v-else` | `{#if}` | `if` | collection-if |
   | `.map` | `v-for` | `{#each}` | `ForEach` | `for` / `.map().toList()` |
   | `.filter` / `.sort` before `.map` | `computed` | `$derived` | computed property | getter |
   | simple handlers (`() => setX(v)`, named functions) | the same | the same | the same | the same |

   An example that uses anything outside the subset is rewritten inside it. It is never shown half-translated.
3. **One demo world per language.** `examples/data.ts` is generated as data for each language (TS/JSON, Swift, Dart).
   The formatters (about 15 functions) are written once per language and share test vectors, the way the token
   vectors work, so every language prints the same dates, money and plurals.
4. **Zen hooks per port.** `useToast`, `useFormState` and the rest get their port equivalents: a Vue composable, a
   Svelte store, a SwiftUI environment value, `ZenToast.of(context)`.
5. **When an example shows a language.** All four must hold:
   - every component it uses is ported in that language;
   - the translation succeeds;
   - the snippet compiles;
   - on the web, its rendered DOM matches the React render (the same DOM-parity harness as §3C, at screen level).

   Otherwise the example says which component is missing, for example "Flutter: Table isn't ported yet". Desktop
   examples (Table, Sidebar, AppShell) will mostly stay web-only until the native ports cover those components.
6. **HTML for examples** is the static markup of the rendered example. It carries the same "needs JavaScript" note
   when the example is interactive.

## 5. Costs and risks

- **Upkeep grows with each language.** Every component change (Figma re-sync, a new prop) has to land in React and in
  every port, and the parity gate fails until it does. Five languages cost roughly five times the upkeep of today's
  component layer. So the plan recommends **only the languages real users need**.
- **HTML makes markup public API.** Renaming a class becomes a breaking change (B).
- **Toolchains.** Flutter is not installed. Swift is tested on macOS only. The ports target Vue 3 and Svelte 5 only (no
  Svelte 4).
- **Peer ownership.** `src/platform/studio/**` belongs to the session "Platform UI/UX redesign với canvas editor".
  Changes to `code/tokenize.ts` and `inspector/CodePanel.tsx` need a SendMessage to that session first.
- **Bundle.** `@babel/parser` is used by the docs only, and lazy-loaded.

## 6. Phases (each one approved on its own)

| # | Content | Tier | Done when |
| --- | --- | --- | --- |
| P1 | Code view base: a shared picker (classic + Studio), the status manifest, the honest not-ready state, the shared highlighter, the snippet parser and neutral tree (no emitter yet) | M | `npm run qa` scoped to button + 3 pages; Studio checked by hand; the parser reads 44/44 playground snippets |
| P2 | HTML + CSS for all 44 playgrounds and 310 examples, the CSS-contract check, the "markup only" note | M | Each HTML snippet pasted into a plain page with `styles.css` shows 0 changed panels against React for the stateless components |
| P2b | Portable example snippets (§4): 310 snippets made complete components, platform helpers removed, subset lint rule, React compile gate, demo data + formatters as a framework-free core with vectors | L | Every React example snippet type-checks; the subset rule passes on 310/310; 0 changed panels (the renders don't change) |
| P3 | Web core extraction + Vue W1 (23) + parity harness + Vue emitter (playgrounds and examples) | L | DOM parity 100% on W1; `vue-tsc` passes on every emitted snippet; every example whose components are all ported shows Vue |
| P4 | Vue W2 then W3 | L × 2 | Same gates |
| P5 | Svelte W1–W3 (reuses the harness and the emitter base) | L × 2 | Same gates with `svelte-check` |
| P6 | Native tokens: compile, test, add shadows | S | `swift test` ✓, `flutter test` ✓ |
| P7 | SwiftUI phone set + Swift emitter | L | Token table + snapshots; snippets build |
| P8 | Flutter phone set + Dart emitter | L | Golden tests; `flutter analyze` |
| P9 | AI and docs per language (API docs, AGENTS.consumer, llms.txt, MCP) | M | `npm run mcp:selftest`, `guidelines:check` |

The order of P3–P8 depends on the decisions below. P1 and P2 are useful whatever is chosen.

## 7. What P1 + P2 deliver on their own

They need no new package. The picker is honest. HTML + CSS works for the 23 stateless components, and markup comes
with a note for the rest. Every other language says plainly what is missing.

## 8. Decisions for the user

1. **Web strategy:** **Decided 2026-11-12: (A).**
   - **(A) Native Vue/Svelte ports on the shared CSS + DOM parity (recommended).**
   - (B) Web Components that wrap the React components. One package then serves Vue, Svelte, Angular and plain HTML,
     with exactly the same behaviour. The cost: it ships the React runtime (~45 kB gzip), offers no SSR, and props that
     take React nodes need mapping.
   - (C) Drop Vue and Svelte, and offer only HTML for the web.
2. **Which languages, and in what order.** **Decided 2026-10-08:** HTML/CSS → Vue → Swift → Flutter → Svelte.
3. ~~Examples: React only, or translate the pure-JSX ones.~~ **Decided 2026-10-03:** examples get every language (§4,
   phase P2b). **Decided 2026-11-12:** the snippet becomes the source of the render (`*.example.tsx` + `?raw`), so
   snippet and render cannot differ (P2b).
4. **The dropdown until then:** **Decided 2026-11-12:** all six, each with its honest state.

## 9. P1 as built (2026-11-13)

- **Where the plan's "Where we are" had moved on:** the classic docs already rendered the Studio's `CodeView` (one
  highlighter, `studio/code/tokenize.ts`, with `html`), and the "Coming Soon" picker was gone (no picker at all). So P1
  added the picker; the Vue/Svelte/Swift/Dart scanners come with their emitters (P3+), when there is code to colour.
- **Picker:** `src/platform/code/SnippetCode.tsx`, a `SelectField` (sm) in place of the language badge, in the classic
  docs (`PlatformCode`, playgrounds and examples) and in Zen Studio (the playground's and the example's Code tab). All
  six languages, each with its state for the snippet ("Not yet", later "Markup only"). The choice is one per viewer
  (`code/preference.ts`: localStorage `zen-docs:code-language`, every tab) and in the address (`?code=vue`).
- **Not ready:** the code area says "Vue isn't available for Button yet." and "React is available." with a link to the
  Installation page's Languages section (`code/LanguagesSection.tsx`: per language, then per component in an
  Accordion). Wrap and Copy leave.
- **Status manifest:** `src/platform/code-languages.generated.json`, built with the guidelines
  (`tools/code-languages/manifest.mjs`; `guidelines:check` fails when stale). A language lists its components in
  `platforms/<language>/code-language.json` (`ready`, `markup`); none exists yet, so only React is ready.
- **Parser:** `src/platform/code/snippet.ts` reads a snippet (a module, imports + bare or sibling tags, imports +
  statements + markup) into `{ imports, elements, statements }`, props as string · number · boolean · enum · icon ·
  node · handler · expression (enum and icon from the props docs). `tests/interaction/code-languages.test.tsx` reads
  every playground's code at its default state: 75/75 on 68 pages (the plan's 44 were PlatformCode call sites). Three
  were not valid TSX and were fixed: ColorSelector and Table had a `…` placeholder, Calendar a comment after its tags. Example `code:` strings: 422 of 458 read; the rest are excerpts with
  `…`, pseudo-code or CSS beside the TSX, which P2b rewrites as complete components.

## 10. P2 as built (2026-11-13)

- **HTML snippet** (`src/platform/code/html.ts`): the specimen's live DOM, written out: only the library's `zen-*`
  classes (the package styles nothing else), no `data-zen-src` / Studio / audit attributes, React ids renamed after the
  element's Zen class (`aria-labelledby`, `for`, `href="#…"` follow), fields as they hold (`value`, `checked`), and
  indentation only where whitespace cannot render (flex, grid, block-in-block, SVG), so the pasted markup draws what
  React drew. The header links `dist/styles.css` and `dist/reset.css` and names the modes in force for `<html>`
  (`data-breakpoint="mobile"` from a phone frame included).
- **Where the specimen is** (`code/specimen.ts`): `ComponentPreview` gives its preview row, `ExampleCard` its stage,
  the Studio's Code tab the example's frame on the canvas. Docs chrome inside a specimen says so:
  `data-snippet-skip` (a playground's readout or ±10% buttons, the screen-reader panel) leaves the snippet,
  `data-snippet-unwrap` (the `PlatformPhone` frame) leaves while its children stay.
- **Status** (`tools/code-languages/html.json`, written by `html-parity.mjs --write`, read by the manifest): ready = a
  stateless component (§1) that matched in every playground it appears in (26); markup only = every other component
  except the overlay surfaces (195); not available = Dialog, BottomSheet, SidePanel, Toast (drawn in the overlay portal,
  nothing in place). HTML is also markup only for any snippet with a handler or a hook (most examples). Markup only
  adds a comment line: "opening, closing, typing and keyboard need JavaScript (use React)".
- **Parity** (`npm run html:parity -- --isolated`, P2's "done"): each top-level element of each stateless playground
  is screenshotted in React, then the snippet is pasted into a plain page that loads only `dist/styles.css` +
  `dist/reset.css`, each element in a box at its React place and size (the docs' layout and decoration of the
  specimen take no part), and the two are compared by visual-diff: **34/34 identical** (a channel one level off does
  not count: AvatarStack's last avatar edge rounds differently between two documents). Informational run on all 53
  component pages: 61/71 identical; the rest are JS-drawn (Chart, Voice, Timeline), JS-sized (Chat, Pagination), the
  phone frame (unwrapped) or docs CSS that changes the component (Tabs' panel padding).
- **CSS contract** (`docs/css-contract.json`, `tools/code-languages/css-contract.mjs`, built with the guidelines):
  per component folder the `.zen-*` classes, `data-*` attributes with the values the CSS matches, and non-token
  `--zen-*` custom properties (74 folders, 2,226 names). A name that disappears fails `guidelines:build` /
  `guidelines:check` unless CHANGELOG's Unreleased section has a "Breaking (markup)" line. Not in `docs/api` as §3.B
  said: six tools (usage-guard, ai-ui, the Studio's compile-api and figma-pull…) read every file there as a
  component's props. It ships with the package (`files`).
- **Highlighter:** `tokenize.ts` reads `<!-- comments -->` in HTML (the snippet's header, the Studio's HTML export).

## 11. P2b decisions and slices (2026-11-13)

**Survey (Babel over `examples/pages`, 2026-11-13):** 500 examples in 85 files (+5 Typography hierarchy); the 310 above
was 2026-10-03. Today's snippets: 17 lines median, 34 p90. The component each render runs: 60 median, 165 p90, 535 max
(Chat, AI UI), so with `?raw` the Code view shows about 3–4× more code. Docs helpers inside renders: the phone frame
135 examples, the desktop frame + logo 74, `DemoFieldDialog` 35, demo media 47. Outside the subset: `useRef` 217, DOM
queries 186, `useEffect` 126, local hooks 110, `requestAnimationFrame` 66; 263/500 already clean.

**Decided by the user (2026-11-13, AskUserQuestion; all three as recommended):**
1. **Harness rule `examples/portable-subset`** on `*.example.tsx`: allowed `useState`, `useId`, `useRef` for elements
   (`ref`, `scrollRef`, `.focus()`), Zen hooks (`useToast`, `useFormState`…), `&&` / ternary, `.map` / `.filter` /
   `.sort` / `.find` / `.slice`, named and arrow handlers, `setTimeout` in a handler. Not allowed: `useEffect` /
   `useLayoutEffect`, context, `forwardRef`, `document` / `window` / `querySelector` / `ResizeObserver` /
   `requestAnimationFrame`. A warning while examples move, an error from the last slice.
2. **Demo data + formatters are a file to copy:** a snippet imports `from "./demo"`; the docs offer `demo.ts` (data and
   formatters, no framework); it is not in the package. The compile gate builds the displayed form.
3. **Phone examples use the AppShell phone pattern** (`<AppShell topNavigation actionBar|bottomNavigation>`, consumer rule
   13); the docs draw only the device around it. Where AppShell lays out differently from `PlatformPhone`'s slots, fix
   AppShell, or show the user A/B shots before merging.

**Shape:** each example is `examples/pages/<page>/<slug>.example.tsx` with a default export, importing only `react`,
`@zen-ds/react` and the demo module; the page file renders it (inside a docs frame when it has one) and shows its
`?raw` (the demo import written as `./demo`). `examples:check` keeps a baseline of examples not moved yet that only
shrinks, and compiles every displayed snippet in a generated fixture project.

**Slices (one PR each; 2–7 touch separate files and can run in parallel once 1 is merged):**

| PR | Content | Examples |
| --- | --- | --- |
| 1 | Foundation (demo core + vectors, `?raw` plumbing, `examples:check`, the subset rule, Studio takes `*.example.tsx`) + pilot Link, Badge | 13 |
| 2 | Display and text: Text, Avatar, Tag, Divider, DockIcon, Image, Progress, Skeleton, Rating, VisuallyHidden, EmptyState, InlineMessage, AlertBanner, Typography | 75 |
| 3 | Controls and forms: Button, Input, Checkbox, RadioButton, Toggle, Slider, SliderField, Segmented, Search, ColorPicker, ColorSelector, Uploader, Form, DatePicker, Calendar | 92 |
| 4 | Navigation and structure: Tabs, Breadcrumbs, Pagination, Stepper, TopNavigation, BottomNavigation, Sidebar, PageHeader, DashboardHeader, ActionBar, Accordion, Layout, ListItem, DescriptionList, Card | 104 |
| 5 | Overlays and feedback: Dialog, BottomSheet, SidePanel, Popover, Menu, Tooltip, Toast, Chip | 50 |
| 6 | Data: Table, SheetTable, Chart, Metric, Schedule, Timeline, Shape, CurvePreview, Voice | 97 |
| 7 | Heavy + close the gate: Chat, AI Chat, AI UI, widgets, App Shell layouts; baseline 0, the rule an error | 74 |

**PR1 as built (2026-11-13):** the shape above, plus: the demo world keeps its path `examples/data.ts` (Zen Studio edits
its values there), the snippet shows it as `./demo` (`examples/exampleCode.ts`) and the Code view copies it as demo.ts;
`npm run examples:check` (QA + CI) compiles every snippet as copied in a fixture project; `examples/portable-subset` is a
`source` rule of the usage harness; vectors in `platforms/tests/demo-vectors.json`. Link and Badge moved: desktop renders
identical, the two phone examples follow AppShell's spacing (A/B to the user). Patterns for the next slices:
`docs/guides/example-patterns.md` §8b.

**PR2 as built (2026-11-14):** the 75 examples of Text, Typography hierarchy, Avatar, Tag, Divider, Dock Icon, Image,
Progress, Skeleton, Rating, Visually Hidden, Empty State, Inline Message and Alert Banner, ported by five agents (three
pages each) and reviewed in one pass. Helper replacements are in §8b of the guide: `StudioLogo` → Thumbnail 2xs + Text,
`DemoFieldDialog` → an inline ModalForm, `platformMedia` → `photos` in the demo world (PlatformMedia keeps its own copy so the Studio's modules never import
data.ts; `examples:check` keeps the two equal — after #401, AP-07), page
CSS → Zen props or inline token styles (all eight page CSS files went), container queries → the breakpoint. A phone
example takes `scrollRef` ("window" in an app); `PlatformPhoneApp` passes the device screen, so large titles fold again
(lost in PR1 too). What the subset costs: loads that started in an effect now start from a button, and focus lands on
the nearest element a ref can reach where a component gives none to its inner control (ListItem's row, Tag's Remove,
EmptyState and InlineMessage actions, TopNavigation's actions) — BACKLOG-user-and-later, waiting for approval.

**PR3 as built (2026-11-19):** the 92 examples of Button, Input, Checkbox, Radio Button, Toggle, Slider, Slider Field,
Segmented, Search, Color Picker, Color Selector, Uploader, Form, Date Picker and Calendar, ported by five agents (three
pages each) and reviewed in one pass; all twelve page CSS files went. New in the demo world: `videos` (the canyon
timelapse) and `calendarEvents` (the 20 events every Calendar example shares). Patterns added: simulated progress is a
`setTimeout` chain started by the handler that adds the file (each step replaces only the file object it moved on
from); a demo seeded as already running starts on the first pointer or focus inside it; `matchMedia` → `useZen()?.
breakpoint`; a Toggle that fills or hugs sits in a Stack with `align="stretch" fillChildren` (no width prop). What the
subset cost here: "Search during an import" opens on the finished import with a button that runs it again; a radio
card selects from its radio row, not its padding, and lost its hover stroke (both were `::after` page CSS); more focus
targets land on the nearest reachable element (Slider's ref is its wrapper, ColorSelector and FileUpload give none) —
added to the BACKLOG-user-and-later line.

**PR5 as built (2026-11-19):** the 50 examples of Dialog, Bottom Sheet, Side Panel, Popover, Menu, Tooltip, Toast and
Chip, ported by four agents (two pages each) and reviewed in one pass; all six page CSS files went. New in the demo
world: `leaveHistory` (Alex's earlier time off, which two Dialog examples had copied). Patterns added: a component
measured with ResizeObserver to pick a narrow layout follows `useZen()?.breakpoint` instead (Dialog card rows, Menu task
rows, Side Panel table columns); where the docs card's width matters (the docked Side Panel starts open only where it
docks), the page measures its frame and passes a prop (`startOpen`), as `scrollRef`; a toast host in a phone app sits
in AppShell's `bottomNavigation` slot above the tab bar, its gap only while a toast shows; a shortcut guard reads the
Menu's controlled `open` instead of `closest('[role="menu"]')`; a name measured for its ellipsis is measured from a
ref as the pointer or focus arrives. What the subset cost here: the brand film waits for Play (autoplay was an effect
reading `matchMedia`); the Toast phone app keeps its scroll when tabs change; Breadcrumbs' crumbs, Table's row
checkboxes and EmptyState's action give focus no target — added to the BACKLOG-user-and-later line. Tooltip's own
close X dropped focus on body: fixed in Tooltip right after (focus goes back to the trigger).

**PR4 as built (2026-11-19):** the 104 examples of Tabs, Breadcrumbs, Pagination, Stepper, Top Navigation, Bottom
Navigation, Sidebar, Page Header, Dashboard Header, Action Bar, Accordion, Layout, List Item, Description List and Card,
ported by six agents (at most three pages each) in the Giám sát session and reviewed in one pass; all ten page CSS files
went (Card's Playground slot rule moved to `platform.css`). New in the demo world: `videos.canyonPortrait`. Patterns
added: where the docs frame's width decides a layout that the breakpoint alone would get wrong at 1512 (Stepper
orientation, Layout's Tasks card, Accordion's docs frame, Description List docking), the page measures and passes a
prop, and the example falls back to the breakpoint without it; full-bleed phone media is a `Box position="absolute"`
layer over the AppShell (`zen-allow-absolute-parent`); a chat thread fills the body above the composer by taking back
the body's margins; `useChatDemo` and `figmaSidebarBrand` (the Zen wordmark) became plain state and the studio logo.
What the subset cost here: videos wait for Play; device labels stay one per example; more focus targets land on titles
or rows (Tabs' tab buttons, Accordion's headers, TopNavigation and ActionBar actions give no ref); the moodboard tiles
use the browser's focus ring (the Accent ring was page CSS). The Sidebar flyout dropped focus on close: fixed in
Sidebar here (Escape or a pick returns focus to the rail item that opened it). The two phone chip rows from PR2/PR3
(Badge, Segmented) now bleed to the screen edge like PR5's Chip row.

**PR6 as built (2026-11-19):** the 97 examples of Table, Sheet Table, Chart, Metric, Schedule, Timeline, Shape, Curve
Preview and Voice, ported by five agents (at most three pages each) in the Giám sát session and reviewed in one pass;
all four page CSS files went. New in the demo world: `clientShares` / `clientSharesYtd`, `teamCapacity`,
`hoursThisWeek`, `scheduleResources`, `bookingSlots`, `roadmapGroups` and `activityLog` (data two to six examples had
copied; one-line formatters such as `hours` stay in each file). Patterns added: a page rule that reached into a
component (Table's progress column, `.zen-progress-bar__label`) becomes a label node with its own min-width; a
component's CSS custom property (`--zen-table-fill-min-width`) and a size container with a sticky Empty State are
inline styles; timer chains that ran in effects (Voice's turns, the recording clock, the missed-turn wait) are
`setTimeout` chains started by the press, each run numbered in a ref so a newer press, or an element whose ref went
null, stops the older one (a paused recorder that leaves the screen lets the microphone go). What the subset cost here:
a load is no longer cancelled on unmount; focus after a Chart import or Undo lands on the card title (LineChart's ref is
its wrapper) and after a Metric drill-in on the pushed screen's title (TopNavigation's leading action takes no ref);
the Table progress label is a node, so the bar loses `aria-valuetext` (its value is still read as a percent); Metric's
drill-in keeps one device label.

**PR7 as built (2026-11-19):** the 74 examples of Chat, AI Chat, AI UI, Widgets (two; the 21 palette widgets keep the
code the Studio palette writes) and App Shell with its five layout pages, ported by eight agents (Chat and AI UI one
each, the layout pages one or two each) and reviewed in one pass. The App Shell part files (`app-shell/a-…`–`g-….tsx`)
went: each layout page lists its own `app-shell-<section>/<slug>.example.tsx`, and `app-shell/` holds the App Shell
page's examples. Page CSS: chat, ai-chat and app-shell.css went; ai-ui.css and widgets.css keep only Playground rules.
New: `@zen-ds/react/ai-ui` (the AI UI runtime, a package entry) is an allowed import, aliased like `@zen-ds/react` in
Vite, Vitest, tsconfig and the compile fixture; the 1.1 MB catalog comes in as a `catalog` prop the page loads lazily
(every example page loads at start-up, so a static import would weigh on every page; an app imports
`@zen-ds/react/ai-ui/catalog.json`). Patterns added: a streamed answer or a playback is a `setTimeout` chain whose steps
stop once a ref'd element of the example is gone (PR6's lesson); a conversation the example opens on is computed in a
`useState` initializer; the live composer and the compose server's status start on the first pointer or focus; App Shell
band and media screens (`mobileTop` band / media, a bar that is not sticky) take no `scrollRef`. What the subset cost
here: ChatMessage's ref is its root, not the bubble; ChatComposer's and AiChatField's refs are their form, not the
textarea or the emoji, model and + buttons (AiChatField's popovers now anchor to the whole field); ChatConversationItem's
ref is its `li`; AiChatBubble's actions take none — focus lands on the title, the list or a status line. The emoji panel
closes on blur instead of a document listener; AI UI's thinking sphere and fade-ins (page CSS) went; "Skeleton first"
opens on the rows (Overdue invoices shows the Skeleton); the Consumer shortcut tiles use the browser's focus ring. Bugs
met → fixed: the harness read `density="small"` Sidebars as shadowless (only `variant="small-density"` is); Voice
messages named a Bao Tran who is not in the demo world and could not delete a sent text; a typed invoices sentence
stayed on the Skeleton; Discover's "Not a match" dropped focus on the page; three Smart home descriptions named what the
screen does not show.

**P2b done (2026-11-19, PR7):** all 505 examples are `*.example.tsx` files that compile as copied; the
`examples:check` baseline is 0 and `examples/portable-subset` is an error (`npm run usage:selftest` fails if it is
ever a warning again). Next in §6 is P3 (web core extraction + Vue W1, whose emitter reads these files), approved on
its own.

## 12. P3 as built (started 2026-11-22)

**Shape (decided in the session, inside §3.C and §8 (A)):**
- **Web core = one entry, the code stays beside React.** `src/core/index.ts` is what a port imports (alias
  `@zen-ds/core`). A component's framework-free part moves out of its `.tsx` into a `model.ts` in its folder (levels,
  sizes, what the root and its parts render for a set of props); shared helpers stay in `components/_shared`. So React's
  imports, the props docs and the QA gate's folder → page rules do not move. `vue:check` proves the core reaches no
  React, stylesheet or `.tsx`. Each move is proven by React's own SSR HTML before and after (`vue-parity.mjs
  --react-snapshot` / `--react-compare`: 199/199 cases unchanged in part 1), not by screenshots.
- **The package:** `platforms/vue` (`@zen-ds/vue`, private until a release is approved). Components are `defineComponent`
  + `h()` in `.ts` (no SFC compiler in the build, exact control of the markup). React → Vue: children → default slot; a
  node prop → a slot of the same name (an `IconName` prop also takes the name as a string); component events → emits
  (`onRemove` → `@remove`); DOM attributes and listeners → the root, with the component's own `data-*` winning as in
  React (`inheritAttrs: false` + `_shared/attrs.ts`). Deprecated aliases and Studio's `overrides` are not ported.
- **Parity harness:** `npm run vue:parity` bundles both libraries with esbuild and renders each case with
  `react-dom/server` and Vue's server renderer in Node (no browser, no gate slot), then compares canonical HTML (comments,
  attribute and class order, style spacing and generated ids do not count). Cases: each component's `<Name>.parity.ts`
  plus one per union member and non-default boolean in the props docs. API check: every React prop is a Vue prop, emit
  or slot (or `notPorted` with a reason), no Vue prop is invented (`inherits` for props the docs leave out, BadgeCounter).
  `--write` records the matching components in `platforms/vue/code-language.json`; the Code view manifest reads it.
- **Types:** vue-tsc 3.3 runs on TypeScript 5 (`typescript5`, an npm alias): it needs TypeScript's JS API, which the
  repo's TypeScript 7 does not ship.
- **Code view until the emitter:** `languages.ts` counts a language as not yet until the Code view writes code in it
  (`WRITES_CODE`), so the picker and the Languages table stay honest while the package grows.
- **W1 roster:** `platforms/vue/waves.json` (the 23 folders and their public components; Motion's `usePresence` and
  Portal's `ZenPortal` / `usePortalContainer` are ported as composables and helpers).

**Part 1 (PR, 2026-11-22):** core + harness + `vue:check` in CI + Badge, BadgeCounter, Button, IconButton, Divider, Icon,
Link, VisuallyHidden, ZenPortalProvider (9/41 of W1, 202 cases, 100%), with `usePresence`, `ZenPortal` and the icon
tooltip (`_shared/tooltip.ts`, Tooltip's `model.ts`: hover wait and placement) they need. `visibleBounds` moved to
`_shared/layer-space.ts` (framework-free; Popover re-exports it).

**Part 2 (W1 rest, 2026-11-22):** AlertBanner, Avatar (+Stack, Status), Box/Stack/Grid/Container, ColorSelector,
DockIcon, EmptyState (+Illustration), FileIcon, Heading/Text/TextRun, InlineMessage, List/ListBox/ListItem,
Metric/MetricTrend, PageHeader, ProgressBar/Circle, the Skeletons, Stepper/StepperItem: **W1 39/39 components, 1,254
cases, 100%.** Four agents (at most three folders each) and this session; reviewed in one pass. Each React move was
proven by `--react-snapshot` / `--react-compare` (every case unchanged), `guidelines:check` (props docs unchanged) and,
for Layout, `styles.css` byte-identical with 0 of 235 per-component CSS entries changed (Layout's pure files lost their
CSS side-effect imports; each `.tsx` that imports them imports the CSS). Decisions in the port:
- **Waits:** `waves.json` `waits` lists a component that renders a later wave's: MetricCard (Card, W2), ToggleListItem
  (Toggle, W2). Metric's `hint` is `notPorted` (Tooltip, W3); the emitter refuses a snippet that uses it.
- **Listener props:** where React shows a part only when a handler is given (AlertBanner/InlineMessage `onClose`,
  Stepper `onStepClick`, ListItem `onClick`), Vue declares the handler as a Function prop: `@close` still binds to it,
  and the component can tell it is there (an `emits` listener is invisible to the component and never re-renders it).
- **Contexts:** React contexts became provide/inject keys read at render time: the grid cell and frame modes (Layout),
  the card content family (`_shared/card-content.ts`), the AppShell chrome (`_shared/app-shell-chrome.ts`),
  EmptyState's card context; their providers (Card, AppShell) come with their waves.
- **Harness:** React 19's server render puts `<link rel="preload" as="image">` before an `<img>`: dropped as a head hint;
  a list of strings is a value, not content (`hideOn`).

**Part 3 (the emitter, 2026-11-22):** `src/platform/code/vue.ts` turns a React snippet (a playground's code or an example
file) into a Vue SFC: `useState` → `ref`, a const derived from state → `computed`, `useId` → `useId`, a ref on an element
→ a template ref (a Zen component's root via `$el`; one row's ref in a list → a function ref), a plain `useRef` →
`{ current }`, `&&` / ternaries → `v-if` / `v-else`, `.map` / `Array.from` → `v-for` (a list item's local consts read as
their expressions), node props → slots (conditional slots for `cond && <X/>`), `onX` → `@x` (kebab for a component's
event, the DOM name otherwise), `setX(v)` → `x = v` (an updater reads the current value), props → `defineProps`, a
module-level helper or constant holding JSX → drawn where it is used, `<Fragment key>` → `<template :key>`. Anything else
(an effect, a component of its own, a spread that carries `children`) is "not translatable": the Code view says why.
What the package has (exports, types, each component's props / emits / slots) is written by `vue-parity.mjs --write`
into `code-language.json`; hooks count as their component (`useToast` → ToastProvider, `languages.ts libraryHooks`).
The Code view (`SnippetCode`) loads Babel and the emitter only when Vue is picked; demo.ts for Vue (`vueDemoOf`) takes
its types from `@zen-ds/vue` and drops the annotations of types not ported yet. Highlighting: `tokenize.ts` `vue`.
Gates: `vue:check` step 4 (`vue-snippets.mjs`): 10/10 examples whose components are all ported translate and
type-check with vue-tsc beside demo.ts; `tests/interaction/code-languages.test.tsx` does the same for every such
playground (vue-tsc runs in Node through a vitest browser command). Three examples spread `{ …, children }` onto an
Avatar; they now call a JSX helper (same render), and the emitter refuses that spread.

## 13. P4 as built (started 2026-11-28)

**W2 (one PR):** 21 of the 24 light folders, by seven agents (at most three folders each) and this session, then one
reviewer. **W2 36/36 components ready, W1 41/41** (MetricCard and ToggleListItem no longer wait): 77 components,
2,217 cases, 100%. Each React move was proven by its group's `--react-snapshot` / `--react-compare` (every case
unchanged) and `guidelines:check`.
- **Waits for W3:** BottomSheet, SidePanel (Dialog's `useModal` / `useOverlayHost`), Search (InputField), Pagination,
  PaginationItem (Chip, InputField), NpsScale (Chip). **notPorted:** ZenProvider `toastPlacement` (ToastProvider renders
  nothing until the first toast), AiChatBubble `actions` (Tooltip), AiChatBlock `suggestions` (Chip), TopNavigation
  `titleMenu` (Menu; an action's `menu` is not in the Vue type), MetricCard `hint` (Tooltip).
- **Value controls:** React's `value` / `defaultValue` / `onValueChange` (and `checked`, `expanded`, `selected`) are
  props plus the emits `update:value` and `valueChange`, so `v-model:value` works. Unset means the component keeps
  its own state (`_shared/controllable.ts`), so Boolean ones default to `undefined`, not Vue's `false`.
- **Shared parts moved to the core:** each folder's `model.ts` (keyboard targets, state models, ids). Chart's palette
  and formats (`Chart/model.ts`, for MetricCard's marks). ZenProvider's modes (`Provider/model.ts`). The liquid glass
  drawing (`_shared/glass-filter.ts`: `attachGlass`, `canRefract`; React's `useLiquidGlass` and Vue's attach it).
- **Harness:** a radio group's `name` made by useId counts as a generated id, and attribute names ignore case
  (`srcSet` / `srcset`). `--write` lists only documented components as ready (BottomNavigationItem renders nothing; its
  API still goes to the emitter).
- **Examples:** 37/37 whose components are all ported translate and type-check. An example that uses a `notPorted` prop
  counts as waiting (vue-snippets and the playground test), as a missing component does. The emitter now draws a
  component's own JSX helpers and consts in place (`const panel = (id, content) => <TabPanel …/>`, markup arguments
  included), types a DOM handler's parameter (`(event: MouseEvent) => …`), turns React's event types into the DOM's and
  imports `useId` used inside an expression, and a playground's `{/* … */}` above its markup (an empty block to the
  parser) becomes an HTML comment. Four examples were rewritten to render the same in a form a template can
  hold: a ref array (moodboard-strip: the radios are found from the group), `let view` set in if/else
  (links-in-running-text: one conditional), a second component in the file (clamp-long-comments: one component, the
  open comments in a list), a flag that did not narrow the file (upload-over-a-photo: `uploading` is the file).
- **Fixed on the way:** FileUpload's Browse Button pointed `aria-describedby` at a caption only the drop zone draws.
  Vue's `UploaderFile` caption and error took `VNodeChild`, which made `ref<UploaderFile[]>()` fail with TS2589.
- **Behaviour parity (user 11-28):** `tests/vue-behaviour` (part of `npm test`, no new library) renders one short
  scenario per interactive component with React and with Vue in Chromium, plays the same clicks, keys and uploads on
  each, and after every step compares the DOM (live values, checked states, focus) and the events the screen
  received. 25 scenarios, all equal at every step; it found no port difference. The canonical HTML (ids, styles,
  serializer) moved from `vue-parity.mjs` to `canonical-html.mjs` so both harnesses share it. Not compared: a
  textarea's text child, which React keeps in step with the value (so a form reset restores the last text in React
  and clears it in Vue).
- **Not in Vue yet:** Segmented's switch to chips when a phone cuts its labels (ChipGroup, W3); TabItem children are
  read from their props, not their slots.


**W3 (one PR, branch from W2's head):** the 15 heavy folders (Tooltip, Toast, Dialog, BottomSheet, SidePanel, Popover,
Menu, Input, Search, Chart, Chat, Chip/ChipGroup, Pagination, DatePicker, Form, Table, Sidebar, AppShell), by ten agents
(one group each) and this session, then one reviewer. **W3 97/97 components ready, W2 42/42, W1 41/41:** 181
components, 4,140 cases, 100%. Every React move was proven by its group's `--react-compare` (all cases unchanged).
- **Waits:** ColorField (it draws ColorSwatch and ColorPicker, in no wave).
- **W2's notPorted props are ported:** ZenProvider `toastPlacement`, AiChatBubble `actions`, AiChatBlock `suggestions`,
  TopNavigation `titleMenu` and an action's `menu`, MetricCard and Metric `hint`; Segmented switches to chips.
- **Shared machinery (`platforms/vue/src/_shared`):** `modal.ts` (useModal, useOverlayHost: the core's `startModal`
  runs the focus trap, Escape, scroll lock and `inert` for both), `layers.ts` (dismissable layers, on the core's
  `_shared/layer-stack.ts`), `element-ref.ts` (an anchor as a ref, getter, `{ current }`, element or component; a
  fragment root's first element), `phone-sheet.ts` (a Menu or Chip popover as a BottomSheet on phones), `toast.ts`,
  `chat.ts`, `sidebar-shell.ts`, `trail-back.ts`, `field-disabled.ts`, `popover-badge.ts` (Table's select editor
  draws Subtle option badges). New in the web core: each heavy folder's `model.ts`, the modal behaviour
  (`Dialog/modal.ts`), the chart scales and measuring (`Chart/charts.ts`, `measure.ts`), Chat's threads, and
  `_shared/form-focus.ts`, `_shared/layer-stack.ts`.
- **Harness:** an id embedded in another attribute (`aria-describedby="…_R_x_-help"`) counts as generated; a React
  alias (PopoverBulkAction = PopoverBunkAction) takes its component's API in the manifest; StepperStep is a typed
  child that renders nothing, as BottomNavigationItem. The behaviour test gained hover and wait steps, finds portalled
  overlays, parks the pointer on a top-most corner after each click, and reads scenario files from
  `tests/vue-behaviour/scenarios/` (since 2026-11-30 each `<group>.test.tsx` is its own test file, run through
  `suite.ts`'s `describeBehaviour`, so each group gets a fresh iframe).
- **Examples (emitter):** 346/346 whose components are all ported translate, compile and type-check (37 in W2). New
  rules: JSX as a value becomes `h()`; the snippet's own components become functional or `defineComponent` ones; early
  returns become v-if screens; TypeScript narrowing is kept with `!`; a handler that sets a state and reads it reads the
  render's value; `let` set by an if/else chain becomes one value; refs become function refs or stay `{ current }` when
  handed on; Zen hooks pass through (`useToast`, `useFormState`), and `useAppShell`, `useZenLabels`, `useZenLocale` are
  read through `.value`; `onChange` on a text box is `@input`. vue-tsc 3.3 turns `//` inside a component's attribute
  into a comment (strings included): the copy it checks escapes them; the Code view shows the original. Three examples
  were rewritten to render the same in a form a template can hold (b2-rail-and-list-detail, sidebar/on-a-phone,
  popover/act-on-a-selection: typed columns, since a template does not infer a row from `rows`).
- **Fixed on the way:** Chat's reactors panel took the first two words for initials ("NV"); it now uses first + last,
  as Chat (React and Vue). Vue EmptyState and SidePanel's exit time read their inputs at render. A Menu trigger whose
  root wraps its button focuses and places on the button. Vue's `characterLimit` takes `false`.
- **Behaviour parity:** 96 scenarios (71 new: overlays, fields, charts, chat, table, shell; hover and wait steps,
  portalled layers) are equal in React and Vue at every step. The playgrounds now in Vue (Dialog, Tooltip) had a
  `confirm` handler (window.confirm in a template) and an un-imported `<Icon>`; both snippets were fixed, and the
  emitter types `event.target` in a change handler as React's ChangeEvent does.
- **Review: two bugs SSR parity cannot catch, both fixed.** A component with a fragment root (IconButton: the button,
  then its tooltip) had a text node as `$el`, so a Menu or Popover anchored to it had no place and focus fell to the
  body. An inline sheet mounted open started its modal before its panel existed (no first focus, no Tab trap).
- **Not in Vue yet:** DatePicker's day grid has no arrow keys in React either (an APG grid would be a new feature).
  Known differences: an Advanced Chip with items has a span root, so its `$el` is the span; SidebarMenuItem reads
  nested rows from child components only; useFormState's Vue bindings are `onValueChange` (`onInput` for dateField).

**W4 (user 11-29 through the supervisor: "Phát hành sau W3, W4 cho 0.2.0"):** `@zen-ds/vue` 0.1.0 is W1–W3 (the tag
waits for the user once W3 is merged). W4 ports the 13 folders made after 2026-10-03 (Calendar, Schedule, Timeline,
PropertyField, SheetTable, Voice, BadgeStatus, ColorPicker, ColorSwatch, CurvePreview, DashboardHeader, Shape,
SliderField), and ColorField with them, for 0.2.0. Its PR is merged on the user's own approval. 0.1.0 was published
on 2026-11-29 (tag `vue-v0.1.0` on main 91037df8); the user approved 0.2.0 for W4 in this session (no tag yet).

**W4 as built (2026-11-29):** seven porting agents (Calendar; PropertyField + BadgeStatus; SheetTable + Voice; ColorSwatch,
ColorPicker, CurvePreview; ColorField; DashboardHeader, Shape, SliderField; then Schedule and Timeline once Calendar was
ready), one emitter agent, one reviewer. **W4 49/49, W3 98/98 (ColorField), W2 42/42, W1 41/41: 231 components**, every
case equal; each React move proven unchanged by `--react-compare`.
- **The Vue package now has every component React has.** AppShellHeader draws its top row as a DashboardHeader, as
  React's does. Composables with React's names: `useCalendarDevice` (a computed ref), `useVoiceLevels` (refs or getters
  in, a shallow ref out; the audio graph starts once mounted).
- **Harness:** a generated id inside a radio `name` (`zen-slots-«r1»`) counts as generated, only after a non-alphanumeric
  character; `vueTypes()` reads every name of an `export type { … }` list (demo.ts keeps `ScheduleResourceData[]`).
- **Examples:** 497/497 whose components are all ported translate, compile and type-check (only the 8 `ai-ui` examples
  wait: that package has no Vue). New emitter rules: empty branches anywhere in a condition chain, slot-only names always
  as slots, helper arguments and generic helpers drawn in place, generic components of the snippet's own, render-prop
  children as scoped slots, attribute-only components, `performance` as a browser name, `useVoiceLevels` with getter
  arguments. 13 examples were rewritten to render the same in a form a template can hold; the Projects example keeps its
  notification state in the page.
- **Review: three findings, all fixed.** Vue's mobile TimelineGantt pulled a scrolled track back to today on every
  recompute (a watch on a new array; now two sources). SliderField took focus back after a blur, in React too (now only
  Enter and Escape return it; interaction test). A controlled ScheduleSlotPicker kept a refused pick checked in Vue (the
  radio group is restored, shared with RadioButton in `_shared/radio-group.ts`).
- **Studio selftest:** ScheduleResource and TimelineMarker pass `avatarSrc`, `avatarName` and `icon` through by name again,
  so part props keep them.
- **Left:** duplicated Vue helpers (`usePictureSize`, the minute clock, `nodeProp`, `dateInput`) could move to `_shared`;
  Calendar's date helpers sit unprefixed in the core (`toDate`, `addDays`, `MINUTE`…), where a later `export *` with the
  same name would be dropped silently. Known differences: a ScheduleSlot's `$el` is its `<label>`; an empty BadgeStatus
  label slot shows the step's name. React edge cases copied as they are: the Gantt scrolls to today only when the week's
  width changes, and group and task ids share one key space.
