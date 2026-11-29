import { defineComponent, h, onMounted, provide, ref, shallowRef, useId, watch, type PropType, type VNode, type VNodeChild } from "vue";
import {
  tableAutosize, tableCalendarDay, tableCommittedText, tableDayOf, tableDayText, tableEditorFirstOption, tableEditorKey, tableInEditorLayer, tableIsoOf, tableLayerOf,
  tableLayerRect, tableNotANumber, tableSelectKey, tableSelectMatches, tableSelectOptionLook, tableSelectPictured, tableTagsList, typographyStyles,
  type BadgeTheme, type TableAlign, type TableCellContent, type TableValueLooks,
} from "@zen-ds/core";
import { useZenLabels } from "../../_shared/context";
import { usePhoneSheet } from "../../_shared/phone-sheet";
import { popoverItemBadgeKey } from "../../_shared/popover-badge";
import { Avatar } from "../Avatar/Avatar";
import { DatePicker } from "../DatePicker/DatePicker";
import { DatePickerSheet } from "../DatePicker/DatePickerSheet";
import { Icon } from "../Icon/Icon";
import { Popover, type PopoverItemData } from "../Popover/Popover";
import { usePortalContainer, ZenPortal } from "../Portal/Portal";
import { useZenLocale } from "../Provider/Provider";
import { Tag } from "../Tag/Tag";
import type { TableCellEditor } from "./types";

// Rows are the app's own type; the Table reads them only through its columns and editors.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Editor = TableCellEditor<any>;
type Content = string | number | VNode;
/** How an edit ended: `refocus` returns focus to the cell (keyboard); a click elsewhere leaves focus where it landed. */
export type TableEditEnd = { refocus: boolean };

const px = (value: number | undefined) => (value === undefined ? undefined : `${value}px`);

/** Floating layer for the editor's Popover, calendar and error bubble, teleported (ZenPortal: <body> or the theme scope)
 * so the table's scroll box (overflow: auto) cannot clip it. A press inside must not blur the cell input (that would
 * commit before a suggestion is picked). Nothing on the server, as React's. */
const editorLayer = (content: VNodeChild) => h(ZenPortal, null, {
  default: () => [h("div", { class: "zen-table-editor__layer", onMousedown: (event: MouseEvent) => event.preventDefault() }, [content])],
});

/**
 * The State=Edit field (Neutral/Pale fill, 2px Focus/Neutral/Solid underline) that overlays the cell (React:
 * TableCellEditorView). Interaction follows Notion's database cells: one click edits, text grows to show long values,
 * Enter saves (Shift+Enter adds a line), Escape leaves and keeps what was typed, select/tags open a searchable list at
 * once, Enter picks the top match or creates the typed tag; a date opens the calendar (a sheet on a phone).
 */
export const TableCellEditorView = defineComponent({
  name: "TableCellEditorView",
  props: {
    editor: { type: Object as PropType<Editor>, required: true },
    row: { type: null as unknown as PropType<unknown>, required: true },
    /** Seed for a text/number edit started by typing a character (replaces the value) or Backspace (""). */
    initial: { type: String },
    align: { type: String as PropType<TableAlign>, required: true },
    /** What the column's cells draw (none for a column with its own `cell`): a select draws its options alike. */
    content: { type: String as PropType<TableCellContent> },
    /** The column's look per value (pictures). */
    looks: { type: null as unknown as PropType<TableValueLooks> },
    /** The column's Content-slot layer per value: a select draws each option with it. */
    cells: { type: Object as PropType<Record<string, Content>> },
    onDone: { type: Function as PropType<(end: TableEditEnd) => void>, required: true },
    onMove: { type: Function as PropType<(direction: 1 | -1) => void>, required: true },
  },
  setup(props) {
    const labels = useZenLabels();
    const locale = useZenLocale();
    // A select editor's options on a badge column draw the Badge as the cell does: Medium Subtle (React: the Popover's
    // `Item[value]/Badge` overrides), unless the value has its own layer.
    provide(popoverItemBadgeKey, (value) => (props.content === "badge" && tableLayerOf(props.cells, value) === undefined ? { background: "subtle" } : undefined));
    const typeOf = () => props.editor.type ?? "text";
    const originalOf = () => (typeOf() === "tags" ? "" : String((props.editor.value as (row: unknown) => string)(props.row) ?? ""));
    const text = ref(props.initial ?? originalOf());
    const tags = ref<string[]>(typeOf() === "tags" ? [...(props.editor.value as (row: unknown) => string[])(props.row)] : []);
    const error = ref<string | null>(null);
    const query = ref("");
    const open = ref(false);
    const input = shallowRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
    const field = shallowRef<HTMLDivElement | null>(null);
    const tagsBox = shallowRef<HTMLSpanElement | null>(null);
    const errorId = useId();
    let done = false;
    const rect = shallowRef<{ top: number; left: number; bottom: number; right: number } | null>(null);
    const portal = usePortalContainer();
    // A date opens Figma's Date-Picker/Mobile sheet on a phone, the calendar popover elsewhere (DateField's rule).
    const phone = usePhoneSheet(field, () => open.value);
    const autosize = () => tableAutosize(input.value);

    onMounted(() => {
      // Focus + caret at the end on open; list editors open their Popover after mount (the cell ref must exist first).
      const element = input.value;
      if (element) { element.focus(); const end = element.value.length; element.setSelectionRange(end, end); autosize(); }
      const type = typeOf();
      if (type === "select" || type === "tags" || type === "date") open.value = true;
      // Rect of the editing cell in the editor layer's px, kept in sync on scroll and resize (for the fixed error bubble).
      watch([() => Boolean(error.value), portal], ([active], _previous, onCleanup) => {
        if (!active) { rect.value = null; return; }
        const update = () => { if (field.value) rect.value = tableLayerRect(field.value, portal.value); };
        update();
        window.addEventListener("scroll", update, true);
        window.addEventListener("resize", update);
        onCleanup(() => { window.removeEventListener("scroll", update, true); window.removeEventListener("resize", update); });
      }, { immediate: true, flush: "post" });
      // The calendar takes the focus once open (APG Date Picker Dialog): the picked day, else today, else the first day.
      watch([open, phone], ([isOpen, isPhone], _previous, onCleanup) => {
        if (typeOf() !== "date" || !isOpen || isPhone) return;
        const frame = requestAnimationFrame(() => tableCalendarDay()?.focus({ preventScroll: true }));
        onCleanup(() => cancelAnimationFrame(frame));
      }, { immediate: true, flush: "post" });
      // Keep the newest tag and the input in view when the chips overflow the cell.
      watch(() => tags.value.length, () => { const box = tagsBox.value; if (box) box.scrollLeft = box.scrollWidth; }, { immediate: true, flush: "post" });
    });

    const finish = (end: TableEditEnd) => { done = true; props.onDone(end); };
    const check = (value: string) => {
      const type = typeOf();
      if (type === "number" && tableNotANumber(value)) return labels.value.enterNumber;
      return type === "tags" || type === "select" ? null : (props.editor as { validate?: (value: string, row: unknown) => string | undefined | null }).validate?.(value, props.row) ?? null;
    };
    /** Saves and ends the edit; returns false (and shows the error) when validation fails. */
    const commit = (end: TableEditEnd, then?: () => void) => {
      if (done) return true;
      const type = typeOf();
      if (type === "tags") {
        const typed = text.value.trim();
        const extra = typed && !tags.value.includes(typed) ? [typed] : [];
        (props.editor.onCommit as (row: unknown, value: string[]) => void)(props.row, [...tags.value, ...extra]);
      } else if (type !== "select") {
        const message = check(text.value);
        if (message) { error.value = message; return false; }
        if (text.value !== originalOf()) (props.editor.onCommit as (row: unknown, value: string) => void)(props.row, tableCommittedText(type, text.value));
      }
      finish(end); then?.();
      return true;
    };
    const revert = (end: TableEditEnd) => finish(end);
    const addTag = (value: string) => {
      const next = value.trim();
      if (next && !tags.value.includes(next)) tags.value = [...tags.value, next];
      text.value = "";
      input.value?.focus();
    };

    return () => {
      const t = labels.value;
      const editor = props.editor;
      const type = typeOf();
      const original = originalOf();
      const commitValue = editor.onCommit as (row: unknown, value: string) => void;
      const minWidth = px(field.value?.offsetWidth);

      // ── date: the calendar opens at once; a pick saves the ISO day, Escape or a click outside leaves the cell as it was.
      if (type === "date") {
        const day = tableDayOf(original);
        const pick = (next: Date | null) => {
          const value = next ? tableIsoOf(next) : "";
          if (value !== original) commitValue(props.row, value);
          finish({ refocus: true });
        };
        const leave = () => { if (!done) revert({ refocus: true }); };
        return h("div", { ref: field, class: "zen-table-editor", "data-align": props.align, "data-type": "date", onMousedown: (event: MouseEvent) => { event.preventDefault(); open.value = true; } }, [
          h("span", { class: `zen-table-editor__value ${typographyStyles["Body/Base/Medium"]}` }, [original ? tableDayText(original, locale.value) : editor.placeholder ?? ""]),
          h(Icon, { name: "icon-calendar-line", decorative: true }),
          editorLayer(phone.value
            ? h(DatePickerSheet, { open: open.value, title: editor["aria-label"], value: day, onApply: (next: Date | null) => pick(next), onOpenChange: (next: boolean) => { if (!next) leave(); } })
            : h(DatePicker, { open: open.value, value: day, anchorRef: field, "aria-label": editor["aria-label"], onValueChange: (next: Date | null) => pick(next), onClose: leave })),
        ]);
      }

      // ── select: a searchable list opens at once (Notion select); Enter picks the top match.
      if (type === "select") {
        const options = (editor as Extract<Editor, { type: "select" }>).options;
        const current = original;
        const visible = tableSelectMatches(options, query.value);
        // Each option draws as its cell will: a person with their avatar (initials without a photo), a square photo, or the
        // Badge with the colour the column's cells give that value.
        const pictured = tableSelectPictured(props.content, options);
        const items = visible.map((option): PopoverItemData => {
          const item = { id: option.value, label: option.label, selected: option.value === current };
          // A value with its own layer (`cells`, e.g. the project's Status instance) draws as that layer.
          const layer = tableLayerOf(props.cells, option.value);
          if (layer !== undefined) return { ...item, label: layer };
          const look = tableSelectOptionLook(option, props.content, pictured, props.looks);
          if (look.kind === "badge") return { ...item, theme: "badge", badgeTheme: look.badgeTheme as BadgeTheme | undefined };
          if (look.kind === "plain") return item;
          return look.kind === "photo" ? { ...item, theme: look.theme, photoSrc: look.photoSrc }
            : { ...item, theme: look.theme, leading: h(Avatar, { size: look.square ? "2xs" : "sm", shape: look.square ? "square" : "circle", theme: "neutral", background: "subtle", alt: "" }, look.initials ? () => look.initials : undefined) };
        });
        const currentLabel = tableLayerOf(props.cells, current) ?? options.find((option) => option.value === current)?.label ?? current;
        const pick = (value: string) => { if (value !== current) commitValue(props.row, value); finish({ refocus: true }); };
        return h("div", { ref: field, class: "zen-table-editor", "data-align": props.align, "data-type": "select", onMousedown: (event: MouseEvent) => { event.preventDefault(); open.value = true; } }, [
          h("span", { class: `zen-table-editor__value ${typographyStyles["Body/Base/Medium"]}` }, [currentLabel]),
          h(Icon, { name: "icon-chevron-up-line", decorative: true }),
          editorLayer(h(Popover, {
            class: "zen-table-editor__popover", open: open.value, anchorRef: field, autoFocus: true, search: true, searchPlaceholder: t.searchOptions, searchValue: query.value,
            onSearchChange: (value: string) => { query.value = value; },
            align: props.align === "right" ? "end" : "start", style: { minWidth }, emptyState: t.noOptionMatches(query.value),
            onKeydown: (event: KeyboardEvent) => {
              const action = tableSelectKey(event, (event.target as HTMLElement).tagName === "INPUT");
              if (!action) return;
              event.preventDefault();
              if (action.kind === "leave") finish({ refocus: true });
              else if (action.kind === "pick") { if (visible[0]) pick(visible[0].value); }
              else { finish({ refocus: true }); props.onMove(action.direction); }
            },
            onOpenChange: (next: boolean) => { if (!next && !done) revert({ refocus: false }); open.value = next; },
            items,
            onSelect: (item: PopoverItemData) => pick(item.id),
          })),
        ]);
      }

      // ── tags: chips + input in the cell and a suggestion list below it (Notion multi-select).
      const allSuggestions = type === "tags" ? (editor as { suggestions?: string[] }).suggestions ?? [] : [];
      const { needle, suggestions, canCreate } = tableTagsList(allSuggestions, tags.value, text.value, type === "tags");
      const onKeydown = (event: KeyboardEvent) => {
        const action = tableEditorKey(event, { type, multiline: Boolean((editor as { multiline?: boolean }).multiline), text: text.value, needle, tags: tags.value.length, listed: Boolean(suggestions.length || canCreate) });
        // Shift+Enter in a multiline text: the browser's new line.
        if (!action || action.kind === "newline") return;
        event.preventDefault();
        // Escape leaves the cell and keeps what was typed (Notion); an invalid value is reverted instead of trapping focus.
        if (action.kind === "leave") { if (!commit({ refocus: true })) revert({ refocus: true }); }
        else if (action.kind === "move") commit({ refocus: true }, () => props.onMove(action.direction));
        else if (action.kind === "list") tableEditorFirstOption()?.focus();
        else if (action.kind === "add-tag") addTag(suggestions[0] ?? text.value);
        else if (action.kind === "save") commit({ refocus: true });
        else tags.value = tags.value.slice(0, -1);
      };
      const inputProps = {
        class: `zen-table-editor__input ${typographyStyles["Body/Base/Medium"]}`,
        value: text.value,
        placeholder: editor.placeholder ?? (type === "tags" ? t.addTag : undefined),
        "aria-label": editor["aria-label"],
        "aria-invalid": error.value ? "true" : undefined,
        "aria-describedby": error.value ? errorId : undefined,
        onInput: (event: Event) => {
          text.value = (event.target as HTMLInputElement).value;
          if (error.value) error.value = null;
          if (type === "tags") open.value = true;
          requestAnimationFrame(autosize);
        },
        onKeydown,
        // Clicking another cell or outside the table saves and leaves focus where the click landed.
        onBlur: (event: FocusEvent) => {
          const next = event.relatedTarget;
          if (next instanceof Node && tableInEditorLayer(next)) return;
          // Focus moving to a control inside this editor (a tag's remove button) is not leaving the cell.
          if (next instanceof Node && field.value?.contains(next)) return;
          if (!done && !commit({ refocus: false })) revert({ refocus: false });
        },
      };
      return h("div", {
        ref: field, class: "zen-table-editor", "data-align": props.align, "data-type": type, "data-invalid": error.value ? "true" : undefined,
        onMousedown: (event: MouseEvent) => {
          // Keep the caret in the input while pressing a tag's remove button (or the empty cell area); the click still fires.
          const target = event.target as HTMLElement;
          if (target === event.currentTarget || target.closest(".zen-table-editor__tags")) { event.preventDefault(); input.value?.focus(); }
        },
      }, [
        type === "tags"
          ? h("span", { ref: tagsBox, class: "zen-table-editor__tags" }, tags.value.map((tag, index) => h(Tag, {
            key: `${tag}-${index}`, remove: true, removeLabel: t.removeItem(tag),
            onRemove: () => { tags.value = tags.value.filter((_, at) => at !== index); input.value?.focus(); },
          }, () => tag)))
          : null,
        type === "text"
          ? h("textarea", { ref: input, rows: 1, ...inputProps })
          : h("input", {
            ref: input,
            inputmode: type === "number" ? "decimal" : undefined,
            "aria-autocomplete": type === "tags" ? "list" : undefined,
            "aria-expanded": type === "tags" ? String(open.value) : undefined,
            onFocus: () => { if (type === "tags") open.value = true; },
            ...inputProps,
          }),
        type === "tags" && (suggestions.length || canCreate)
          ? editorLayer(h(Popover, {
            class: "zen-table-editor__popover", open: open.value, anchorRef: field, align: props.align === "right" ? "end" : "start", label: needle ? undefined : t.suggestions, style: { minWidth },
            onOpenChange: (next: boolean) => { open.value = next; if (!next) input.value?.focus(); },
            items: [
              ...suggestions.map((item) => ({ id: item, label: item })),
              ...(canCreate ? [{ id: "__create__", label: t.createOption(text.value.trim()), leading: h(Icon, { name: "icon-plus-line", decorative: true }) }] : []),
            ],
            onSelect: (item: PopoverItemData) => addTag(item.id === "__create__" ? text.value : item.id),
          }))
          : null,
        error.value && rect.value
          ? editorLayer(h("span", { id: errorId, role: "alert", class: `zen-table-editor__error-tooltip ${typographyStyles["Caption/Medium"]}`, style: { top: `${rect.value.bottom + 4}px`, left: `${rect.value.left + 16}px` } }, [error.value]))
          : null,
      ]);
    };
  },
});
