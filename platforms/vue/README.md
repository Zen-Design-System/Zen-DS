# @zen-ds/vue

Zen for Vue 3 (Code view P3, plan `docs/research/code-languages-plan-2026-10-03.md` §3.C, §12). Native Vue components
that render the same markup, classes and `data-*` attributes as `@zen-ds/react`, so the same `styles.css` draws them.
Not published yet: the package builds and ships once the user approves a release.

## How it stays the same as React

- **One web core.** The logic both frameworks need (sizes, levels, what a root renders for a set of props, labels, icon
  data) lives once, framework-free, in `src/core` (a component's `model.ts` beside its React file, re-exported by
  `src/core/index.ts`). Components here import `@zen-ds/core` (a path alias to it) and never copy it.
- **DOM parity.** `npm run vue:parity` renders every case of each component's `<Name>.parity.ts` with
  `react-dom/server` and Vue's server renderer and compares the HTML, plus a case per union member and boolean the props
  docs list. It also checks the API: every React prop is a Vue prop, emit or slot, and no Vue prop is invented.
  `-- --write` records the matching components in `code-language.json`, which the docs' Code view reads.
- **Behaviour parity.** `tests/vue-behaviour` (part of `npm test`) renders one short scenario per interactive component
  with both libraries in Chromium, plays the same clicks and keys on each, and after every step compares the DOM (with
  live values, checked states and focus) and the events the screen received. A newly ported interactive component
  adds its scenario there.
- **Types.** `npm run vue:check` runs parity, the core's boundary check and `vue-tsc` (TypeScript 5) on the package.

## The React API in Vue

| React | Vue |
| --- | --- |
| `children` | the default slot |
| a node prop (`startIcon`, `leading`, `tooltip`) | a slot of the same name; an `IconName` prop also takes the name as a string (`start-icon="icon-plus-line"`) |
| `onRemove`, `onClose`… (component events) | `@remove`, `@close`: an emit, or a Function prop where React shows a part only when the handler is given (the close button) |
| DOM events and attributes (`onClick`, `disabled`, `aria-*`, `data-*`, `id`) | attributes and listeners where React puts them: the root, or a control's native element (a ToggleButton's `<input>`, an Image's `<img>`) (`@click`, `disabled`) |
| `value` / `defaultValue` / `onValueChange` (also `checked`, `expanded`, `selected`) | `value` / `default-value` props and the emits `update:value` and `value-change`, so `v-model:value="x"` works; left unset (`undefined`), the component keeps its own state |
| `className`, `style` | `class`, `style` (merged with the component's own) |
| `ref` to the root element | a template ref's `$el` |
| `as={RouterLink}` | `:as="RouterLink"` |

Prop names stay the same (`theme`, `level`, `leadingIcon`; templates may write them kebab-case). Deprecated aliases
(`variant`, `color`, `leftIcon`, `onChange` beside `onCheckedChange`) and Zen Studio's `overrides` are not ported. A
data object an app keeps in a ref (`UploaderFile`, a tab, a crumb, an action) takes text or a `VNode`, never
`VNodeChild`, whose nested arrays make `ref()` unwrap without end.

## Waves

`waves.json` lists each wave's React folders and components. A component is listed as ready only when its parity is
100%. React contexts are provide/inject keys read at render time (`_shared/context.ts`, `card-content.ts`,
`app-shell-chrome.ts`, `search-shape.ts`); their providers come with their components.

- **W1 (P3):** the 23 stateless folders, 41 of 41 with MetricCard and ToggleListItem, which waited for Card and Toggle.
- **W2 (P4, 2026-11-28):** the 24 light folders, 36 components ready. ZenProvider gives the token modes, labels and
  locale (`useZen`, `useZenLabels`, `useZenLocale`); value controls share `_shared/controllable.ts`; liquid glass
  (`_shared/liquid-glass.ts`) draws through the core's `attachGlass`, as React's does.
  - Waiting for wave 3 (`waits`): BottomSheet and SidePanel (Dialog's focus trap and overlay host), Search (InputField),
    Pagination and PaginationItem (Chip, InputField), NpsScale (Chip).
  - Props left for wave 3 (`notPorted`; an example that uses one counts as waiting, not as a failure): ZenProvider
    `toastPlacement`, AiChatBubble `actions` (Tooltip), AiChatBlock `suggestions` (Chip), TopNavigation `titleMenu`
    and an action's `menu` (Menu), Metric and MetricCard `hint` (Tooltip).
  - Not yet in Vue: Segmented's switch to chips when a phone cuts its labels (a ChipGroup, after measuring); TabItem
    children are read from their props, not their slots.
- **W3 (P4):** the 14 heavy folders, Popover first.

## In the docs' Code view

`src/platform/code/vue.ts` writes a snippet's Vue from its React code (plan §12, part 3); it reads `code-language.json`
for what the package exports and each component's props, emits and slots. `npm run vue:check` translates every example
whose components are all here and type-checks them with vue-tsc.
