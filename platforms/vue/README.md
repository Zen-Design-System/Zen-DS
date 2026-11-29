# @zen-ds/vue

Zen for Vue 3 (Code view P3, plan `docs/research/code-languages-plan-2026-10-03.md` §3.C, §12). Native Vue components
that render the same markup, classes and `data-*` attributes as `@zen-ds/react`, so the same `styles.css` draws them.

## Install

From the licensed registry, as `@zen-ds/react` (`npx zen-ds init` adds the `@zen-ds` line to `.npmrc`):

```bash
npm install @zen-ds/vue
```

```ts
// main.ts
import "@zen-ds/vue/styles.css"; // once; "@zen-ds/vue/reset.css" after it is an optional page reset
```

```vue
<script setup lang="ts">
import { Button, Stack } from "@zen-ds/vue";
</script>

<template>
  <Stack direction="row" gap="sm">
    <Button level="primary" start-icon="icon-plus-line" @click="save">Save changes</Button>
  </Stack>
</template>
```

Vue 3.5+ is a peer dependency. Waves 1–4 are in the package (`waves.json`): every component React has, 231 in all.
0.1.0 is waves 1–3 (the plan's 61 folders); wave 4 (the folders made after the plan) is for 0.2.0.

## The package build

`npm run vue:build` writes `dist/`: one ES module per source file, the web core they import under `dist/core` (the
`@zen-ds/core` alias resolves inside this repo only, so the core ships inside the package), declarations from tsc on
TypeScript 5, and `@zen-ds/react`'s `styles.css`, `reset.css` and fonts as they are (it runs `npm run build:lib` first).
`npm run vue:verify-package` packs it into `dist-pack/vue/`, installs it in a throwaway app
(`examples/vue-consumer-smoke`) and checks exports, that only `vue` lies outside the package, `vue-tsc` with
`skipLibCheck: false`, a `vite build` held to its budgets, and `renderToString` in Node. CI runs it on every pull
request; a `vue-vX.Y.Z` tag publishes (`.github/workflows/release.yml`, job `publish-vue`).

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
| hooks (`useToast`, `useFormState`, `useAnchoredPosition`, `useExclusivePopover`, `useIconTooltip`) | composables of the same name and arguments, called in `setup` |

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
  (`_shared/liquid-glass.ts`) draws through the core's `attachGlass`, as React's does. What waited for wave 3 came with it
  (BottomSheet, SidePanel, Search, Pagination, NpsScale, Segmented's chips on a phone, and the props that needed a
  Tooltip, Chip, Toast or Menu). TabItem children are read from their props, not their slots.
- **W3 (P4, 2026-11-29):** the 14 heavy folders plus ChipGroup, 97 components ready: Tooltip, Toast, Dialog,
  BottomSheet, SidePanel, Popover, Menu, Input (the fields), Search, DatePicker, Form, Chip, ChipGroup, Pagination, Chart,
  Chat, Table, Sidebar, AppShell. ColorField waited for ColorSwatch and ColorPicker (wave 4).
  - Overlays draw nothing until they are mounted, as React's do, so the server HTML matches; `tests/vue-behaviour`
    proves the open state (focus trap and restore, Escape, scroll lock, `inert`). The modal machinery is
    `_shared/modal.ts` (`useModal`, `useOverlayHost`); light dismiss `_shared/layers.ts`; phone sheets
    `_shared/phone-sheet.ts`.
  - Known differences: an Advanced Chip with a list has a `span` root around its button, so its template ref's `$el`
    is the span (React's ref is the button; a Menu around it still finds the button). A SidebarMenuItem takes nested
    rows from child SidebarMenuItems only (React also takes an item array as children). `useFormState`'s bindings fit
    the Vue fields: `field()` and `selectField()` give `onValueChange`, `dateField()` gives `onInput` (React:
    `onChange`).
- **W4 (P4, 2026-11-29, for 0.2.0):** the 13 folders made after the plan, 49 components: Calendar (12), Schedule (9),
  Timeline (8), PropertyField (7), BadgeStatus, SheetTable (4), VoiceRecorder, AiVoiceConversation (`useVoiceLevels`),
  ColorSwatch, ColorPicker, CurvePreview, DashboardHeader, Shape, SliderField; and ColorField. AppShellHeader now draws
  its top row as a DashboardHeader, as React's does.
  - Composables with React's hook names: `useCalendarDevice(() => props.device, rootRef)` gives a computed ref;
    `useVoiceLevels(stream, options)` takes refs or getters and gives a shallow ref, and starts its audio graph only
    once mounted.
  - Known differences: a ScheduleSlot's template ref `$el` is its `<label>` (React's ref is the radio `<input>`).

## In the docs' Code view

`src/platform/code/vue.ts` writes a snippet's Vue from its React code (plan §12, part 3); it reads `code-language.json`
for what the package exports and each component's props, emits and slots. `npm run vue:check` translates every example
whose components are all here and type-checks them with vue-tsc.
