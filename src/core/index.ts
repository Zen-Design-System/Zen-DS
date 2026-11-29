/*
 * The web core (Code view P3, plan docs/research/code-languages-plan-2026-10-03.md §3.C): the framework-free logic
 * React and the web ports (Vue today, Svelte later) share, so a port imports it instead of copying it. Nothing it reaches
 * imports React, a stylesheet or the DOM at load (npm run vue:check proves it).
 *
 * The modules stay beside the React code that uses them: a component's own part is a `model.ts` in its folder (moved out
 * of its .tsx: levels, sizes, what the root and its parts render for a set of props), shared helpers stay in
 * components/_shared. So React's imports and the QA gate's rules (a component folder's files map to its page) do not
 * move; this file is the one entry the ports read.
 */

// Shared helpers
export * from "../components/_shared/scale";
export { contentToneAliases, contentToneGroups, contentTones, contentToneToken, contentToneVar, resolveContentTone, type ContentTone } from "../components/_shared/contentTone";
export { toneFromStatus, type StatusAlias } from "../components/_shared/status";
export { dataAttributes } from "../components/_shared/data-attributes";
export { isPerBreakpoint, resolveAt, type Responsive, type ResponsiveBreakpoint } from "../components/_shared/responsive";
export { fixedLayerSpace, visibleBounds, type LayerSpace } from "../components/_shared/layer-space";
export { resolveZenLabels, zenLabels, type ZenLabelOverrides, type ZenLabels } from "../components/_shared/labels";
export { typographyStyles, type TypographyStyleName } from "../tokens/typography.generated";
export { cornerRadiusValue, cornerSmoothingStyle, type CornerRadiusProps, type CornerSmoothingProps } from "../components/_shared/corners";
export { gradientStyle, type ZenGradient } from "../components/_shared/gradient";
export { imageFillMode, imageFillModes, imageFillStyle, knownPictureSize, pictureSizeProbe, shownPicture, type ImageCrop, type ImageFillMode, type ImageFillProps, type PictureSize } from "../components/_shared/image-fill";
export { frameModeScope, zenModeAttributes, type ZenModeAxis } from "../components/_shared/modes";
export { attachGlass, canRefract } from "../components/_shared/glass-filter";
export { glassStyles, type GlassParams, type GlassStyleName } from "../styles/generated/glass-styles";

// Icons: the registry, the core set components draw, the names
export { getRegisteredIcon, loadIconBucket, preloadIcons, registerIcons, resolveIconName, warnUnknownIcon } from "../components/Icon/registry";
export { coreIcons } from "../icons/generated/core";
export { iconNames, type IconColorMode, type IconDefinition, type IconName } from "../icons/generated/names";

// Components' own parts
export * from "../components/Badge/model";
export * from "../components/Button/model";
export * from "../components/Divider/model";
export * from "../components/Icon/model";
export * from "../components/Link/model";
export * from "../components/Tooltip/model";
export * from "../components/Toast/model";
export * from "../components/VisuallyHidden/model";
export * from "../components/Stepper/model";
export * from "../components/AlertBanner/model";
export * from "../components/InlineMessage/model";
export * from "../components/EmptyState/model";
export * from "../components/DockIcon/model";
export * from "../components/FileIcon/model";
export * from "../components/FileIcon/fileIconData";
export * from "../components/ColorSelector/model";
export * from "../components/Avatar/model";
export * from "../components/Progress/model";
export * from "../components/Skeleton/model";
export * from "../components/Layout/model";
export * from "../components/Layout/sizing";
export * from "../components/Layout/position";
export * from "../components/Layout/effects";
export * from "../components/Layout/appearance";
export * from "../components/Layout/cell";
export * from "../components/Layout/mask-outline";
export * from "../components/Text/model";
export * from "../components/MetricWidget/model";
export * from "../components/ListItem/model";
export * from "../components/PageHeader/model";
export * from "../components/Provider/model";
export * from "../components/AiChat/model";
export * from "../components/Toggle/model";
export * from "../components/Checkbox/model";
export * from "../components/RadioButton/model";
export * from "../components/Slider/model";
export * from "../components/Rating/model";
export * from "../components/Tag/model";
export * from "../components/Image/model";
export * from "../components/Uploader/model";
export * from "../components/Flag/model";
export * from "../components/Flag/flagNames";
export * from "../components/Tabs/model";
export * from "../components/Segmented/model";
export * from "../components/Breadcrumbs/model";
export * from "../components/Card/model";
export * from "../components/Accordion/model";
export * from "../components/DescriptionList/model";
export * from "../components/TopNavigation/model";
export * from "../components/BottomNavigation/model";
export * from "../components/ActionBar/model";
// Wave 3, group 2: the modal behaviour (DOM only, run while a modal is open), the invalid-field helpers it shares with Form.
export * from "../components/Dialog/model";
export * from "../components/Dialog/modal";
export * from "../components/BottomSheet/model";
export * from "../components/SidePanel/model";
export { afterErrorsRender, countInvalidFields, focusFirstInvalidField, invalidFields } from "../components/_shared/form-focus";
// Wave 3, group 3: anchored placement, one popover at a time, item rows and keys (Popover); the menu's placement, keys and
// typeahead (Menu); the dismissable-layer registry every popup shares.
export * from "../components/Popover/model";
export * from "../components/Menu/model";
export { addLayer, isOutsideLayer, openLayerEntry, type LayerEntry } from "../components/_shared/layer-stack";
// Wave 3, group 5: the field shell, label, help text and Leading/Trailing slot; DateField and NumberField parsing; the
// option lists of SelectField and AutocompleteField; Rich Text's commands and undo history (DOM only); Search; the
// allowlist sanitiser RichTextField runs on outside HTML (DOM only).
export * from "../components/Input/model";
export * from "../components/Search/model";
export { sanitizeHtml } from "../components/_shared/sanitize-html";
// Wave 3, group 4: the chart family's types, palette, formats, scales and keys (model), what each chart draws (charts),
// and its measuring (DOM only: the Tooltip's shift, the beside legend's wrap, a Chart Card's grow).
export * from "../components/Chart/model";
export * from "../components/Chart/charts";
export * from "../components/Chart/measure";
// Wave 3, group 8: the Sidebar's rows, root, rail state and flyout dismiss; the AppShell's layout, toggle, root, header
// parts and measuring (DOM only: the shell's size, the floating actions on scroll, the header's stacked top row).
export * from "../components/Sidebar/model";
export * from "../components/AppShell/model";
// Wave 3, group 9: Chat's types, reaction and action sets, menu keys, what its cards, pill, composer and rows draw, the
// hold layer's placement, the reply preview, the emoji panel and who reacted (model); the thread's pinning (DOM only).
export * from "../components/Chat/model";
export * from "../components/Chat/thread";
// Wave 3, group 6: the Date Picker's types, calendar maths, selection and day states, month/year wheel and Time-Picker
// parsing, plus its focus lookups (DOM only); the Form family's field wiring, fieldset attributes, when the actions stack
// (DOM only) and useFormState's value rules.
export * from "../components/DatePicker/model";
export * from "../components/Form/model";
// Wave 3, group 7: the Chip's axes, its own choice, what its button and parts render, its keys and picks; ChipGroup's
// Tab stop and radio keys; Pagination's slots, page and range, and its page-size input's parsing.
export * from "../components/Chip/model";
export * from "../components/ChipGroup/model";
export * from "../components/Pagination/model";
// Wave 3, group 10: Table's sorting, selection, editors (choice, keys, shorthand edits), how cells read their rows, the
// bulk bar's groups and More menu, and its DOM helpers (focus a cell, measure the bar, place the error bubble); the ISO
// days of a date column (table-prefixed: the names are generic).
export * from "../components/Table/model";
export { dayFromText as tableDayFromText, dayOf as tableDayOf, dayText as tableDayText, isoOf as tableIsoOf, ISO_DAY as TABLE_ISO_DAY } from "../components/Table/tableDates";
