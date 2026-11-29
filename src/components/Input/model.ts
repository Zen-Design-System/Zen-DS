import { typographyStyles } from "../../tokens/typography.generated";
import type { IconName } from "../../icons/generated/names";
import type { ZenLabels } from "../_shared/labels";
import { scaleKey } from "../_shared/scale";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";

/*
 * Input's framework-free part (Code view P4, plan docs/research/code-languages-plan-2026-10-03.md §13): sizes and states,
 * what the field shell, label, help text and Leading/Trailing slot render for a set of props, the parsing and stepping of
 * DateField and NumberField, the option lists of SelectField and AutocompleteField, and Rich Text's commands, URLs and
 * undo history. React's Input.tsx and Vue's Input folder both read it.
 */

export const inputSizes = ["small", "medium", "large", "xlarge"] as const;
export const headingInputSizes = ["h1", "h2", "h3"] as const;
/** Mirrors the State axis exposed by Figma's Input/Text-Field set. */
export const inputStates = [
  "default",
  "hover",
  "focused",
  "typing",
  "inputted",
  "read-only",
  "disabled",
  "inputted-error",
  "blank-error",
  // Kept as a compatibility alias for the first Storybook version.
  "error",
] as const;
/** CSS / Figma key (the `data-size` value). */
export type InputSizeKey = (typeof inputSizes)[number];
/** Short (canonical) or long Figma spelling — both render the same. */
export type InputSize = "sm" | "md" | "lg" | "xl" | "small" | "medium" | "large" | "xlarge";
export type InputState = (typeof inputStates)[number];
export type TextAreaSize = Exclude<InputSize, "xlarge" | "xl">;
export type HeadingInputSize = (typeof headingInputSizes)[number];
export type InputHelpTheme = "neutral" | "negative" | "warning" | "positive";
export const inputLayouts = ["stacked", "inline"] as const;
export type InputLayout = (typeof inputLayouts)[number];
export type InputContentState = "default" | "focused" | "typing" | "inputted" | "disabled";
export type InputConditionState = "default" | "success" | "wrong";
export type ControlBarSelectItemTheme = "subtle" | "solid" | "inverse";
export type ControlBarSelectItemState = "default" | "hover" | "selected";

/* ── Label, help text, content ──────────────────────────────────────────────────────────────────────────────────── */

/** InputLabel's `tooltip` as content: text or a node shows a Tooltip; `true` only the icon. */
export const inputLabelTooltipContent = <T>(tooltip: boolean | T | undefined | null): T | null =>
  tooltip === true || tooltip === false || tooltip === undefined || tooltip === null ? null : tooltip;

/** Figma .Primitives/Input/Help-Text: the icon of each theme. */
export const inputHelpIcon = (theme: InputHelpTheme): IconName =>
  theme === "negative" ? "icon-alert-octagon-line" : theme === "positive" ? "icon-check-line" : theme === "warning" ? "icon-alert-triangle-line" : "icon-info-circle-line";
/** Neutral = Caption/Regular; Negative/Warning/Positive = Caption/Medium. */
export const inputHelpClass = (theme: InputHelpTheme) => `zen-input-help ${typographyStyles[theme === "neutral" ? "Caption/Regular" : "Caption/Medium"]}`;

/** Figma `.Primitives/Input/Input-Content/Default`'s text style per size. */
export const inputContentClass = (size: InputSizeKey) => `zen-input-content ${typographyStyles[size === "small" ? "Body/Small/Medium" : size === "large" ? "Heading/4" : "Body/Base/Medium"]}`;

/** Figma Input-Conditions Condition-Item: the icon of each state. */
export const inputConditionIcon = (state: InputConditionState): IconName =>
  state === "success" ? "icon-check-line" : state === "wrong" ? "icon-x-small-line" : "icon-minus-line";

/* ── Leading / Trailing ─────────────────────────────────────────────────────────────────────────────────────────── */

/** A Leading/Trailing picker option (`label`, `caption`, `icon`, `flag` are text or a node in the framework). */
export type InputLeadingTrailingOptionShape<Node> = { value: string; label: Node; caption?: Node; icon?: IconName | Node; flag?: Node };

export interface InputLeadingTrailingModelInput<Option extends { value: string; label: unknown }> {
  size?: TextAreaSize;
  active?: boolean;
  disabled?: boolean;
  /** Inside a Disabled field (FieldDisabledContext). */
  fieldDisabled: boolean;
  label: unknown;
  showLabel?: boolean;
  dropdown?: boolean;
  showDropdown?: boolean;
  /** The slot has children of its own. */
  hasChildren: boolean;
  options?: Option[];
  value?: string;
  popoverLabel?: string;
  interactive?: boolean;
  hasOnClick: boolean;
  ariaLabel?: string;
  open: boolean;
}

/** What `.Primitives/Input/Leading-Trailing` renders: decorative slot, action button or picker. */
export function inputLeadingTrailingModel<Option extends { value: string; label: unknown }>({ size: sizeProp = "md", active: activeProp = true, disabled: disabledProp = false, fieldDisabled, label, showLabel = true, dropdown = false, showDropdown, hasChildren, options, value, popoverLabel, interactive: requestedInteractive, hasOnClick, ariaLabel, open }: InputLeadingTrailingModelInput<Option>) {
  const size = scaleKey(sizeProp, inputSizes);
  // Figma Field-Only State=Disabled swaps its slots to Active=No: inside a disabled field the slot is inactive and locked.
  const active = activeProp && !fieldDisabled;
  const disabled = disabledProp || fieldDisabled;
  const hasLabel = showLabel && label !== undefined && label !== null && label !== "";
  const hasOptions = Boolean(options?.length);
  // Default: labelled pickers and action slots are clickable; an icon-only slot with options stays decorative.
  const interactive = requestedInteractive ?? ((hasLabel && hasOptions) || hasOnClick);
  const isPicker = interactive && hasOptions;
  const resolvedDropdown = isPicker || (showDropdown ?? dropdown);
  const current = options?.find((option) => option.value === value);
  // Figma's Elements frame (label · children · chevron) only exists with content: an empty one would add the root gap
  // after an icon-only or flag-only slot (Label=No, Dropdown=No: 16 / 20 / 24 wide).
  const hasElements = hasLabel || resolvedDropdown || hasChildren;
  // Icon names draw at the slot's Element-Size/Popular: Small 16 · Medium 20 · Large 24.
  const iconSize = size === "small" ? "sm" : size === "large" ? "md" : "base";
  const attributes = { "data-size": size, "data-active": active ? "true" : "false", "data-label": showLabel ? "true" : "false", "data-dropdown": resolvedDropdown ? "true" : "false", "data-icon-only": hasLabel ? undefined : "true" };
  const shownLabel = current?.label ?? label;
  const pickerName = ariaLabel ?? (popoverLabel ? `${popoverLabel}: ${typeof shownLabel === "string" ? shownLabel : value ?? ""}` : undefined);
  return {
    size,
    active,
    disabled,
    hasLabel,
    interactive,
    isPicker,
    resolvedDropdown,
    current,
    hasElements,
    iconSize: iconSize as "sm" | "md" | "base",
    attributes,
    labelClass: `zen-input-leading-trailing__label ${typographyStyles[size === "large" ? "Heading/4" : "Body/Base/Medium"]}`,
    dropdownIcon: (open ? "icon-chevron-up-line" : "icon-chevron-down-line") as IconName,
    dropdownIconSize: (size === "small" ? "sm" : "base") as "sm" | "base",
    pickerName,
    // Icon-only slots show their name as a tooltip (Zen rule); labelled slots already read.
    tooltipLabel: interactive && !hasLabel && !open ? (isPicker ? pickerName : ariaLabel) : false as const,
  };
}

/* ── Field shell ────────────────────────────────────────────────────────────────────────────────────────────────── */

/** Field text style: XLarge fields use Heading/4 (Figma Input-Content Large), every other size Body/Base/Medium. */
export const inputFieldTextStyle = (size: InputSizeKey | undefined) => typographyStyles[size === "xlarge" ? "Heading/4" : "Body/Base/Medium"];
/** Figma Input/Text-Area: Small takes Input-Content Size=Small (Body/Small/Medium), Medium and Large Body/Base/Medium. */
export const textAreaTextStyle = (size: InputSizeKey) => typographyStyles[size === "small" ? "Body/Small/Medium" : "Body/Base/Medium"];

/** A consumer's `aria-describedby` plus the field's own help/error message id (space-separated IDREFs). */
export const inputDescribedBy = (...ids: (string | undefined)[]) => ids.filter(Boolean).join(" ") || undefined;

/** `characterLimit={true}` → "length/maxLength" (or just the length without a maxLength); anything else as given. */
export const inputCharacterCount = <T>(characterLimit: T | true | undefined, length: number, maxLength: number | undefined): T | string | undefined =>
  characterLimit === true ? (maxLength !== undefined ? `${length}/${maxLength}` : String(length)) : characterLimit;

export function normalizeInputState(state: InputState | undefined, error?: unknown): InputState {
  if (state === "error") return "blank-error";
  // An error message always wins over the interaction states (Figma Blank-Error / Inputted-Error);
  // only Read-only and Disabled keep their own look.
  if (error && (state === undefined || state === "default" || state === "hover" || state === "focused" || state === "typing")) return "blank-error";
  if (error && state === "inputted") return "inputted-error";
  return state ?? "default";
}

/** The `disabled` / `readOnly` props pick the Figma state when no explicit `state` is set; Disabled wins. */
export const inputFieldStateFrom = (state: InputState | undefined, disabled?: boolean, readOnly?: boolean): InputState | undefined =>
  state ?? (disabled ? "disabled" : readOnly ? "read-only" : undefined);

/** The field shell for a set of props: its root attributes, whether it is disabled, inline, and the affordance icon size. */
export function inputFieldShellModel({ size, state, error, layout = "stacked", className }: { size?: InputSizeKey; state?: InputState; error?: unknown; layout?: InputLayout; className?: string }) {
  const resolvedState = normalizeInputState(state, error);
  const inline = layout === "inline";
  return {
    resolvedState,
    disabled: resolvedState === "disabled",
    inline,
    // Icon names draw at the affordance size, Field-Only's Leading-Trailing icon: Small 16 · Medium and Large 20 · XLarge 24.
    iconSize: (size === "small" ? "sm" : size === "xlarge" ? "md" : "base") as "sm" | "md" | "base",
    rootClass: ["zen-input-field", className].filter(Boolean).join(" "),
    rootAttributes: { "data-size": size ?? "medium", "data-state": resolvedState, "data-layout": inline ? "inline" : undefined },
    inlineLabelClass: `zen-input__inline-label ${typographyStyles["Body/Base/Medium"]}`,
  };
}

/** Whether a help/error message or count is drawn under the field (FieldMessage). */
export const inputHasCharacterLimit = (characterLimit: unknown) => characterLimit !== undefined && characterLimit !== null && characterLimit !== false;

type KeyEventLike = { key: string; preventDefault(): void; stopPropagation(): void };
/**
 * Escape on an open field popup (SelectField list, DateField calendar, Leading/Trailing picker, AutocompleteField list)
 * closes only that popup. The key is used up here: preventDefault for document listeners (useModal) and stopPropagation
 * for React ones, so a surrounding Dialog, ModalForm or Side Panel stays open. Returns whether it was Escape.
 */
export function closePopupOnEscape(event: KeyEventLike, close: () => void) {
  if (event.key !== "Escape") return false;
  event.preventDefault();
  event.stopPropagation();
  close();
  return true;
}

// Clicks on padding, icons or empty space inside the field act on the field itself; interactive children
// (steppers, clear buttons, Leading/Trailing pickers) keep their own behaviour.
const fieldInteractiveSelector = "button, a[href], input, textarea, select, [contenteditable='true'], [role='button'], [role='listbox'], [role='option'], .zen-popover";
const primaryFieldSelector = ".zen-input__native, .zen-select__trigger, [contenteditable='true']";
type ControlEventLike = { target: EventTarget | null; currentTarget: EventTarget | null; preventDefault(): void };
/** Mouse down on the field's padding, icons or empty space focuses its native control. */
export function focusFieldFromControl(event: ControlEventLike) {
  if ((event.target as Element).closest(fieldInteractiveSelector)) return;
  const field = (event.currentTarget as Element).querySelector<HTMLElement>(primaryFieldSelector);
  if (!field || (field as HTMLInputElement).disabled) return;
  event.preventDefault(); // keep focus where it will land instead of flashing to <body>
  field.focus();
}
/** A click anywhere in a Select's field opens it. */
export function openFieldFromControl(event: ControlEventLike) {
  if ((event.target as Element).closest(fieldInteractiveSelector)) return;
  const trigger = (event.currentTarget as Element).querySelector<HTMLButtonElement>(".zen-select__trigger");
  if (trigger && !trigger.disabled) trigger.click(); // a Select opens from anywhere in its field
}

/* ── SelectField ────────────────────────────────────────────────────────────────────────────────────────────────── */

/** The value a SelectField starts with: a placeholder keeps it empty until a pick; without one the first option is preselected. */
export const selectFieldDefaultValue = (defaultValue: unknown, hasPlaceholder: boolean, options: readonly { value: string }[]) =>
  defaultValue == null ? (hasPlaceholder ? "" : options[0]?.value ?? "") : String(defaultValue);

/**
 * The trigger's name: the field's label and its own value ("Project, Online banking redesign"), as a native select is.
 * The <label> points at the hidden <select>, so the button alone would read only its value.
 */
export const selectFieldLabelledBy = (id: string, hasLabel: boolean, ariaLabelledBy?: string, ariaLabel?: string) =>
  hasLabel ? `${id}-label ${id}-trigger` : ariaLabelledBy ? `${ariaLabelledBy} ${id}-trigger` : ariaLabel ? `${id}-name ${id}-trigger` : undefined;

/** The options a phone sheet lists for its search query (label contains the query, case-insensitive). */
export const selectFieldSheetOptions = <O extends { label: string }>(options: readonly O[], query: string) =>
  options.filter((option) => !query.trim() || option.label.toLowerCase().includes(query.trim().toLowerCase()));

export const selectOptionMetaClass = `zen-select__option-meta ${typographyStyles["Body/Small/Regular"]}`;

/* ── DateField ──────────────────────────────────────────────────────────────────────────────────────────────────── */

export function parseDateFieldValue(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value !== "string" || !value) return null;
  const usDate = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (usDate) {
    const parsed = new Date(Number(usDate[3]), Number(usDate[1]) - 1, Number(usDate[2]));
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
/** A complete MM/DD/YYYY that names a real day (02/31/2026 is not one), as typed into a DateField. */
export function parseTypedDate(text: string): Date | null {
  const match = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(text);
  if (!match) return null;
  const [month, day, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}
export const calendarDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
/** A date outside `minDate` / `maxDate`. Text counts once it holds a 4-digit year: "10/01/202" (half-typed) would
 * otherwise read as the year 202. */
export function isDateOutOfRange(value: unknown, date: Date | null, minDate?: Date, maxDate?: Date) {
  if (!date || (typeof value === "string" && !/\d{4}/.test(value))) return false;
  return Boolean((minDate && calendarDay(date) < calendarDay(minDate)) || (maxDate && calendarDay(date) > calendarDay(maxDate)));
}
/** A picked day as the field shows it: MM/DD/YYYY. */
export const formatDateFieldText = (date: Date) => `${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")}/${date.getFullYear()}`;
/** The calendar day a keyboard opening focuses: the selected day, else today, else the first day that can be picked. */
export function dateFieldFocusDay(root: ParentNode | null | undefined): HTMLElement | null {
  const grid = root?.querySelector(".zen-date-picker__panels");
  return grid?.querySelector<HTMLElement>(".zen-date-picker__day:is([data-state^='range-selected'], [data-state='single-selected'])")
    ?? grid?.querySelector<HTMLElement>(".zen-date-picker__day[aria-current='date']:not(:disabled)")
    ?? grid?.querySelector<HTMLElement>(".zen-date-picker__day:not(:disabled):not(.is-blank)")
    ?? null;
}

/* ── ColorField ─────────────────────────────────────────────────────────────────────────────────────────────────── */

/** The ColorSwatch beside the hex follows the field's leading icon: sm 16 in Small, md 20 in Medium and Large, lg 24 in XLarge. */
export const colorFieldSwatchSize = (size: InputSizeKey): "sm" | "md" | "lg" => (size === "small" ? "sm" : size === "xlarge" ? "lg" : "md");
/** Six typed hex digits (with or without `#`) are a whole colour, applied at once; a shorter hex waits for Enter or blur. */
export const colorFieldWholeHex = (text: string) => /^#?[0-9a-f]{6}$/i.test(text.trim());
/** The picker's Saturation area, which ArrowDown in the field opens and focuses. */
export const colorFieldPickerArea = (root: ParentNode | null | undefined) => root?.querySelector<HTMLElement>(".zen-color-picker__area") ?? null;

/* ── AutocompleteField ──────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * The option list for a query: options not yet selected whose label holds it, and — so Manual-Add-New counts it as
 * existing and shows no Create row — an option already added as a Tag whose label is the query.
 */
export function autocompleteLists<O extends { id: string; label: string }>(options: readonly O[], selected: readonly string[], query: string) {
  const normalizedQuery = query.trim().toLowerCase();
  return {
    available: options.filter((option) => !selected.includes(option.id) && option.label.toLowerCase().includes(normalizedQuery)),
    alreadyAdded: normalizedQuery ? options.filter((option) => selected.includes(option.id) && option.label.trim().toLowerCase() === normalizedQuery) : [],
  };
}
/** Figma Autocomplete-Field State. */
export const autocompleteState = ({ disabled, readOnly, error, open }: { disabled: boolean; readOnly: boolean; error: unknown; open: boolean }) =>
  disabled ? "disabled" : readOnly ? "view-only" : error ? "error" : open ? "focused" : "default";
/** Removing a Tag: the next value, and where focus goes once it has rendered (the removed tag's index among the drawn tags). */
export function autocompleteRemoval(selected: readonly string[], optionId: string, known: (id: string) => boolean) {
  const next = selected.filter((item) => item !== optionId);
  return { next, pending: { key: next.join("\u0000"), index: selected.filter(known).indexOf(optionId) } };
}
/** A created label that is already an option is not created again. */
export const autocompleteHasLabel = (options: readonly { label: unknown }[], label: string) =>
  options.some((option) => typeof option.label === "string" && option.label.trim().toLowerCase() === label.toLowerCase());

/* ── NumberField ────────────────────────────────────────────────────────────────────────────────────────────────── */

const decimalPlaces = (n: number) => (String(n).split(".")[1] ?? "").length;

/** NumberField's arithmetic: precision from `step` and `min`, clamping, parsing typed text, stepping. */
export function numberFieldModel({ current, min, max, step = 1 }: { current: number | null; min?: number; max?: number; step?: number }) {
  const precision = Math.max(decimalPlaces(step), decimalPlaces(min ?? 0));
  const clamp = (n: number) => Number(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)).toFixed(precision));
  return {
    precision,
    inputMode: (precision > 0 ? "decimal" : "numeric") as "decimal" | "numeric",
    clamp,
    /** A committed number: clamped, or null for an empty field or text that is no number. */
    resolve: (next: number | null) => (next === null || Number.isNaN(next) ? null : clamp(next)),
    /** The number one step up (1) or down (-1), before clamping. */
    stepped: (direction: 1 | -1) => (current ?? (min !== undefined && direction > 0 ? min - step : 0)) + direction * step,
    atMin: min !== undefined && current !== null && current <= min,
    atMax: max !== undefined && current !== null && current >= max,
  };
}
export const parseNumberFieldText = (text: string) => (text.trim() === "" || text.trim() === "-" ? null : Number(text.replace(",", ".")));

/* ── HeadingField ───────────────────────────────────────────────────────────────────────────────────────────────── */

export const headingFieldClass = (headingSize: HeadingInputSize) => `zen-heading-field__native ${typographyStyles[headingSize === "h1" ? "Heading/1" : headingSize === "h2" ? "Heading/2" : "Heading/3"]}`;
/** Pasted line breaks become spaces, so a multi-line heading stays one paragraph. */
export const headingFieldPasteText = (text: string) => text.replace(/^[\r\n]+|[\r\n]+$/g, "").replace(/\s*[\r\n]+\s*/g, " ");

/* ── Rich text ──────────────────────────────────────────────────────────────────────────────────────────────────── */

export type RichTextCommand =
  | "undo" | "redo"
  | "bold" | "underline" | "italic" | "strikethrough"
  | "align-left" | "align-center" | "align-right" | "align-justify"
  | "bulleted-list" | "numbered-list" | "outdent" | "indent"
  | "link" | "image" | "video"
  | "clear-format";
export type RichTextBlockType = "p" | "h1" | "h2" | "h3";
/** The Text style options with English names; RichTextEditorBar shows the same block types named in the locale. */
export const richTextBlockTypeOptions: { label: string; value: RichTextBlockType }[] = [
  { label: "Paragraph", value: "p" },
  { label: "Heading 1", value: "h1" },
  { label: "Heading 2", value: "h2" },
  { label: "Heading 3", value: "h3" },
];
/** The locale's names of the block types (RichTextEditorBar's Text style field). */
export const richTextBlockTypeLabels = (labels: ZenLabels["richText"]): { label: string; value: RichTextBlockType }[] => [
  { label: labels.paragraph, value: "p" },
  { label: labels.heading1, value: "h1" },
  { label: labels.heading2, value: "h2" },
  { label: labels.heading3, value: "h3" },
];

/** `label` is the item's key in the locale's `richText` labels (en "Undo", "Bold", "Insert link"…). */
export type RichTextEditorBarItem = {
  command: RichTextCommand;
  label: keyof ZenLabels["richText"];
  icon: IconName;
  toggle?: boolean;
};
/** Figma `.Primitives/Rich-Text/Editor-Bar` (6385:36476), left to right. `select` marks the Text style field,
 * `divider` a vertical Divider/Default between blocks. */
export const richTextEditorBarLayout: (RichTextEditorBarItem[] | "select" | "divider")[] = [
  [
    { command: "undo", label: "undo", icon: "icon-flip-backward-line" },
    { command: "redo", label: "redo", icon: "icon-flip-forward-line" },
  ],
  "select",
  [
    { command: "bold", label: "bold", icon: "icon-bold-02-line", toggle: true },
    { command: "underline", label: "underline", icon: "icon-underline-02-line", toggle: true },
    { command: "italic", label: "italic", icon: "icon-italic-02-line", toggle: true },
    { command: "strikethrough", label: "strikethrough", icon: "icon-strikethrough-line", toggle: true },
  ],
  "divider",
  [
    { command: "align-left", label: "alignLeft", icon: "icon-align-left-line", toggle: true },
    { command: "align-center", label: "alignCenter", icon: "icon-align-center-line", toggle: true },
    { command: "align-right", label: "alignRight", icon: "icon-align-right-line", toggle: true },
    { command: "align-justify", label: "justify", icon: "icon-align-justify-line", toggle: true },
  ],
  "divider",
  [
    { command: "bulleted-list", label: "bulletedList", icon: "icon-list-line", toggle: true },
    { command: "numbered-list", label: "numberedList", icon: "icon-dot-number-line", toggle: true },
    { command: "outdent", label: "decreaseIndent", icon: "icon-left-indent-01-solid" },
    { command: "indent", label: "increaseIndent", icon: "icon-right-indent-01-solid" },
  ],
  "divider",
  [
    { command: "link", label: "insertLink", icon: "icon-link-01-line", toggle: true },
    { command: "image", label: "insertImage", icon: "icon-image-line" },
    { command: "video", label: "insertVideo", icon: "icon-film-02-line" },
  ],
  "divider",
  [{ command: "clear-format", label: "clearFormatting", icon: "icon-type-strikethrough-02-line" }],
];

/** The Editor-Bar's focusable items (roving tabindex), without the disabled ones. */
export const richTextBarFocusables = (bar: ParentNode | null | undefined) =>
  [...(bar?.querySelectorAll<HTMLButtonElement>(".zen-control-bar-item, .zen-select__trigger") ?? [])].filter((el) => !el.disabled);
/** ARIA toolbar keys: the index ArrowRight / ArrowLeft / Home / End move to, or -1. */
export const richTextBarKeyTarget = (key: string, current: number, count: number) =>
  key === "ArrowRight" ? (current + 1) % count
    : key === "ArrowLeft" ? (current - 1 + count) % count
      : key === "Home" ? 0 : key === "End" ? count - 1 : -1;

export const richTextExec: Partial<Record<RichTextCommand, [string, string?]>> = {
  bold: ["bold"], underline: ["underline"], italic: ["italic"], strikethrough: ["strikeThrough"],
  "align-left": ["justifyLeft"], "align-center": ["justifyCenter"], "align-right": ["justifyRight"], "align-justify": ["justifyFull"],
  "bulleted-list": ["insertUnorderedList"], "numbered-list": ["insertOrderedList"], outdent: ["outdent"], indent: ["indent"],
};
const richTextStateQueries: [RichTextCommand, string][] = [
  ["bold", "bold"], ["underline", "underline"], ["italic", "italic"], ["strikethrough", "strikeThrough"],
  ["align-center", "justifyCenter"], ["align-right", "justifyRight"], ["align-justify", "justifyFull"],
  ["bulleted-list", "insertUnorderedList"], ["numbered-list", "insertOrderedList"],
];
export const safeRichTextUrl = (raw: string) => {
  const url = raw.trim();
  if (!url) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`;
  return /^(https?:|mailto:)/i.test(withScheme) ? withScheme : null;
};
export const escapeRichTextAttribute = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** A selection boundary as child indexes from the editor root plus an offset. The editor is normalised before a step is
 *  saved, so the indexes still match after the step's HTML is parsed back in. */
export type RichTextPoint = { path: number[]; offset: number };
export type RichTextSelection = { anchor: RichTextPoint; focus: RichTextPoint } | null;
/** One undo step of a RichTextField: its HTML and the selection to restore with it. */
export type RichTextStep = { html: string; selection: RichTextSelection };
const richTextPoint = (root: Node, node: Node | null, offset: number): RichTextPoint | null => {
  if (!node || !root.contains(node)) return null;
  const path: number[] = [];
  for (let current = node; current !== root && current.parentNode; current = current.parentNode) path.unshift(Array.prototype.indexOf.call(current.parentNode.childNodes, current));
  return { path, offset };
};
export const saveRichTextSelection = (root: Node): RichTextSelection => {
  const selection = document.getSelection();
  const anchor = selection?.rangeCount ? richTextPoint(root, selection.anchorNode, selection.anchorOffset) : null;
  const focus = selection?.rangeCount ? richTextPoint(root, selection.focusNode, selection.focusOffset) : null;
  return anchor && focus ? { anchor, focus } : null;
};
const richTextNodeAt = (root: Node, point: RichTextPoint): [Node, number] | null => {
  let node: Node = root;
  for (const index of point.path) {
    const child = node.childNodes[index];
    if (!child) return null;
    node = child;
  }
  return [node, Math.min(point.offset, node.nodeType === Node.TEXT_NODE ? (node as Text).length : node.childNodes.length)];
};
/** Put a saved selection back; without one (the first step), the caret goes to the end of the last text, or into the
 *  last empty paragraph (before its placeholder <br>). */
export const restoreRichTextSelection = (root: Node, saved: RichTextSelection) => {
  const selection = document.getSelection();
  if (!selection) return;
  const anchor = saved ? richTextNodeAt(root, saved.anchor) : null;
  const focus = saved ? richTextNodeAt(root, saved.focus) : null;
  if (anchor && focus) { selection.setBaseAndExtent(anchor[0], anchor[1], focus[0], focus[1]); return; }
  let end: Node = root;
  while (end.lastChild && end.lastChild.nodeName !== "BR") end = end.lastChild;
  const offset = end.nodeType === Node.TEXT_NODE ? (end as Text).length : Math.max(0, end.childNodes.length - (end.lastChild?.nodeName === "BR" ? 1 : 0));
  selection.setBaseAndExtent(end, offset, end, offset);
};
/** An empty editor is "" before it is focused and one empty paragraph after: both are the same (empty) content. */
const sameRichTextHtml = (a: string, b: string) => a === b || (/^(<p><br><\/p>)?$/.test(a) && /^(<p><br><\/p>)?$/.test(b));
/** Typing of one kind (inserting or deleting characters) within this many ms of the last keystroke is one undo step. */
const RICH_TEXT_TYPING_STEP_MS = 1000;
export const richTextTypingKind = (inputType: string | undefined) => (inputType === "insertText" ? "insert" : /^delete(Content|Word|SoftLine|HardLine)/.test(inputType ?? "") ? "delete" : null);

/**
 * A RichTextField's own undo history. The browser's undo stack (execCommand "undo") is shared by every field on the page,
 * so the Editor-Bar's Undo could undo typing in another field, and it cannot tell whether this field has anything to
 * undo. `before` is the selection just before the edit being recorded: undo puts the caret back there.
 */
export type RichTextHistory = { steps: RichTextStep[]; index: number; typing: string | null; at: number; before: RichTextSelection; marked: boolean };
export const emptyRichTextHistory = (): RichTextHistory => ({ steps: [], index: -1, typing: null, at: 0, before: null, marked: false });
/** A new history at the editor's current content (first render, or a `value` set from outside). */
export const startRichTextHistory = (el: HTMLElement): RichTextHistory => {
  el.normalize();
  return { steps: [{ html: el.innerHTML, selection: null }], index: 0, typing: null, at: 0, before: null, marked: false };
};
/** Remember the selection just before an edit (typing: every keystroke; a command: its first execCommand). */
export const markRichTextBefore = (h: RichTextHistory, el: HTMLElement) => {
  h.before = saveRichTextSelection(el);
  h.marked = true;
};
/** Record the content as a new step, or grow the current step while the same kind of typing goes on. True when a step changed. */
export function recordRichTextStep(h: RichTextHistory, el: HTMLElement, typing: string | null): boolean {
  if (h.index < 0) return false;
  el.normalize();
  const html = el.innerHTML;
  let changed = false;
  if (!sameRichTextHtml(html, h.steps[h.index].html)) {
    const now = Date.now();
    const step = { html, selection: saveRichTextSelection(el) };
    if (typing && typing === h.typing && now - h.at < RICH_TEXT_TYPING_STEP_MS && h.index > 0 && h.index === h.steps.length - 1) {
      h.steps[h.index] = step;
    } else {
      if (h.before) h.steps[h.index] = { ...h.steps[h.index], selection: h.before };
      h.steps = [...h.steps.slice(0, h.index + 1), step];
      h.index = h.steps.length - 1;
    }
    h.typing = typing;
    h.at = now;
    changed = true;
  }
  h.before = null;
  h.marked = false;
  return changed;
}
/** Undo (-1) or redo (+1): put that step's content and selection back. False when there is no such step. */
export function travelRichTextHistory(h: RichTextHistory, el: HTMLElement, delta: -1 | 1): boolean {
  const target = h.index + delta;
  if (target < 0 || target >= h.steps.length) return false;
  h.index = target;
  h.typing = null;
  // Back to empty: keep the paragraph a focused editor starts with, so typing goes on in a block.
  el.innerHTML = h.steps[target].html || "<p><br></p>";
  el.focus({ preventScroll: true });
  restoreRichTextSelection(el, h.steps[target].selection);
  return true;
}

/**
 * The editor's HTML as the field reports it. execCommand copies computed styles onto inline tags when it moves content
 * between blocks (color: inherit, letter-spacing…): keep semantic tags only; blocks keep their text-align.
 */
export function cleanRichTextEditor(el: HTMLElement) {
  el.querySelectorAll<HTMLElement>("[style]").forEach((node) => {
    const align = /^(p|div|h[1-6]|li|ul|ol|blockquote)$/i.test(node.tagName) ? node.style.textAlign : "";
    node.removeAttribute("style");
    if (align) node.style.textAlign = align;
  });
  el.querySelectorAll("span:not([class])").forEach((span) => span.replaceWith(...span.childNodes));
  // Lists made from a paragraph end up nested in it (<p><ul>…</ul></p>), which is invalid HTML.
  el.querySelectorAll("p").forEach((paragraph) => { if (paragraph.querySelector(":scope > ul, :scope > ol")) paragraph.replaceWith(...paragraph.childNodes); });
}

/** The formatting at the caret (the Editor-Bar's Selected items) and the block type it sits in. */
export function richTextActiveState(selection: Selection, editor: HTMLElement | null): { active: Partial<Record<RichTextCommand, boolean>>; blockType: RichTextBlockType } {
  const next: Partial<Record<RichTextCommand, boolean>> = {};
  for (const [command, query] of richTextStateQueries) { try { next[command] = document.queryCommandState(query); } catch { next[command] = false; } }
  next["align-left"] = !next["align-center"] && !next["align-right"] && !next["align-justify"];
  const anchorElement = selection.anchorNode instanceof Element ? selection.anchorNode : selection.anchorNode?.parentElement;
  next.link = Boolean(anchorElement?.closest("a") && editor?.contains(anchorElement.closest("a")));
  const block = (document.queryCommandValue("formatBlock") || "p").toLowerCase().replace(/[<>]/g, "");
  return { active: next, blockType: (["h1", "h2", "h3"].includes(block) ? block : "p") as RichTextBlockType };
}

/** Clear formatting turns the headings in the selection into paragraphs (formatBlock would wrap lists into <p>). */
export function richTextHeadingsToParagraphs(editor: HTMLElement | null, range: Range | null) {
  editor?.querySelectorAll("h1, h2, h3").forEach((heading) => {
    if (range && !range.intersectsNode(heading)) return;
    const paragraph = document.createElement("p");
    paragraph.append(...heading.childNodes);
    heading.replaceWith(paragraph);
  });
}

export type RichTextInsert = "link" | "image" | "video";
/** Insert dialog copy: title and action are the toolbar item's name in the locale; the URL placeholders are examples. */
export const richTextInsertCopy: Record<RichTextInsert, { label: "insertLink" | "insertImage" | "insertVideo"; placeholder: string }> = {
  link: { label: "insertLink", placeholder: "https://example.com" },
  image: { label: "insertImage", placeholder: "https://…/image.png" },
  video: { label: "insertVideo", placeholder: "https://…/video.mp4" },
};
/** The HTML an insert adds at the caret (a link on a collapsed selection shows its URL). */
export const richTextInsertHtml = (kind: RichTextInsert, url: string) =>
  kind === "link" ? `<a href="${escapeRichTextAttribute(url)}">${escapeRichTextAttribute(url)}</a>`
    : kind === "image" ? `<img src="${escapeRichTextAttribute(url)}" alt="" />`
      : `<video src="${escapeRichTextAttribute(url)}" controls></video><p><br></p>`;
