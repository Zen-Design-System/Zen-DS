import { defineComponent, h, nextTick, onBeforeUnmount, onMounted, onUpdated, ref, shallowRef, useId, watch, type PropType, type SlotsType } from "vue";
import {
  cleanRichTextEditor, emptyRichTextHistory, inputCharacterCount, inputSizes, markRichTextBefore, normalizeInputState, recordRichTextStep, richTextActiveState,
  richTextBarFocusables, richTextBarKeyTarget, richTextBlockTypeLabels, richTextEditorBarLayout, richTextExec, richTextHeadingsToParagraphs, richTextInsertCopy,
  richTextInsertHtml, richTextTypingKind, safeRichTextUrl, sanitizeHtml, scaleKey, startRichTextHistory, travelRichTextHistory, typographyStyles,
  type ControlBarSelectItemTheme, type RichTextBlockType, type RichTextCommand, type RichTextInsert, type TextAreaSize,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { provideFieldDisabled } from "../../_shared/field-disabled";
import { Button } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { Popover } from "../Popover/Popover";
import { fieldLabel, fieldShell, part } from "./field";
import { commonFieldProps, type FieldSlots } from "./props";
import { InputField } from "./Input";
import { ControlBarSelectItem } from "./InputParts";
import { SelectField } from "./SelectField";

/**
 * Figma `.Primitives/Rich-Text/Editor-Bar`, React: RichTextEditorBar. Undo/Redo · Text style Select (Small) ·
 * Bold/Underline/Italic/Strikethrough · alignment · lists and indent · link/image/video · clear formatting. Items keep
 * the editor's selection (mouse-down does not steal focus); arrow keys, Home and End move between items (ARIA toolbar
 * pattern, one tab stop). `active` marks the formatting at the caret; `disabled` is `true` for the whole bar or a map
 * of commands. Emits `command` (with the item's button) and `blockTypeChange`. `class` and `data-*` reach the root.
 */
export const RichTextEditorBar = defineComponent({
  name: "RichTextEditorBar",
  inheritAttrs: false,
  props: {
    /** Figma Control-Bar/Select-Item Theme used by every item. */
    theme: { type: String as PropType<ControlBarSelectItemTheme>, default: "subtle" },
    /** Commands shown as Selected (aria-pressed): the formatting at the caret. */
    active: { type: Object as PropType<Partial<Record<RichTextCommand, boolean>>>, default: () => ({}) },
    /** `true` disables the whole bar (Read-only field); a map disables single commands (undo with no history). */
    disabled: { type: [Boolean, Object] as PropType<boolean | Partial<Record<RichTextCommand, boolean>>>, default: undefined },
    blockType: { type: String as PropType<RichTextBlockType>, default: "p" },
    /** id of the editor the bar formats. */
    controls: { type: String },
  },
  emits: {
    command: (_command: RichTextCommand, _trigger: HTMLButtonElement) => true,
    blockTypeChange: (_blockType: RichTextBlockType) => true,
  },
  setup(props, { attrs, emit }) {
    const t = useZenLabels();
    const bar = shallowRef<HTMLElement | null>(null);
    const focusIndex = ref(0);
    // Roving tabindex: one tab stop for the whole bar (after every render, as React's effect).
    const rove = () => {
      const items = richTextBarFocusables(bar.value);
      items.forEach((el, index) => { el.tabIndex = index === Math.min(focusIndex.value, items.length - 1) ? 0 : -1; });
    };
    onMounted(rove);
    onUpdated(rove);
    watch(focusIndex, rove, { flush: "post" });
    const onKeydown = (event: KeyboardEvent) => {
      if ((event.target as Element).closest(".zen-popover")) return;
      const items = richTextBarFocusables(bar.value);
      const current = items.indexOf(document.activeElement as HTMLButtonElement);
      if (current < 0) return;
      const next = richTextBarKeyTarget(event.key, current, items.length);
      if (next < 0) return;
      event.preventDefault();
      focusIndex.value = next;
      items[next].focus();
    };
    return () => {
      const allDisabled = props.disabled === true;
      const isDisabled = (command: RichTextCommand) => allDisabled || (typeof props.disabled === "object" && Boolean(props.disabled[command]));
      return h("div", {
        ...dataAttrs(attrs),
        ref: bar,
        class: ["zen-rich-text-editor-bar", attrs.class],
        role: "toolbar",
        "aria-label": (attrs["aria-label"] as string | undefined) ?? t.value.formatting,
        "aria-controls": props.controls,
        onKeydown,
        onFocusin: (event: FocusEvent) => { const index = richTextBarFocusables(bar.value).indexOf(event.target as HTMLButtonElement); if (index >= 0) focusIndex.value = index; },
      }, richTextEditorBarLayout.map((block, index) => {
        if (block === "divider") return h("span", { key: `divider-${index}`, class: "zen-rich-text-editor-bar__divider", "aria-hidden": "true" });
        if (block === "select") {
          return h(SelectField, {
            key: "select", class: "zen-rich-text-editor-bar__select", size: "small", "aria-label": t.value.textStyle, popoverLabel: t.value.textStyle,
            options: richTextBlockTypeLabels(t.value.richText), value: props.blockType, readOnly: allDisabled,
            onChange: (event: Event) => emit("blockTypeChange", (event.target as HTMLSelectElement).value as RichTextBlockType),
          });
        }
        return h("span", { key: `block-${index}`, class: "zen-rich-text-editor-bar__group" }, block.map((item) => h(ControlBarSelectItem, {
          key: item.command,
          // The ⌘K shortcut finds the link item by its command, not by its (translated) name.
          "data-command": item.command,
          theme: props.theme,
          state: props.active[item.command] ? "selected" : "default",
          "aria-label": t.value.richText[item.label],
          title: t.value.richText[item.label],
          "aria-pressed": item.toggle ? Boolean(props.active[item.command]) : undefined,
          disabled: isDisabled(item.command),
          onMousedown: (event: MouseEvent) => event.preventDefault(),
          onClick: (event: MouseEvent) => emit("command", item.command, event.currentTarget as HTMLButtonElement),
        }, { icon: () => h(Icon, { name: item.icon, decorative: true }) })));
      }));
    };
  },
});

const { size: _size, leading: _leading, trailing: _trailing, layout: _layout, ...richTextFieldProps } = commonFieldProps;

/**
 * Figma `Input/Richtext` (6385:17480), React: RichTextField. The Editor-Bar (optional) above a Text-Area field whose
 * control is a content-editable editor. Its value is HTML: `value` (v-model:value) or `default-value`, sanitised before it
 * reaches the page; `@value-change` reports the HTML and its plain text on every edit. Undo / Redo (the bar, ⌘Z, ⇧⌘Z,
 * Ctrl+Y) step through this field's own history. ⌘K inserts a link, ⇧⌘S strikes through; a paste is plain text.
 * `class` and `data-*` attributes reach the root.
 */
export const RichTextField = defineComponent({
  name: "RichTextField",
  inheritAttrs: false,
  props: {
    ...richTextFieldProps,
    id: { type: String },
    /** Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<TextAreaSize>, default: "md" },
    /** HTML content (controlled). */
    value: { type: String, default: undefined },
    defaultValue: { type: String },
    placeholder: { type: String },
    readOnly: { type: Boolean, default: false },
    required: { type: Boolean, default: false },
    /** Counted against `characterLimit` true (plain text length); not enforced. */
    maxLength: { type: Number },
    /** Figma `Control-Bar` boolean: show the Editor-Bar above the field. */
    editorBar: { type: Boolean, default: true },
    /** Control-Bar/Select-Item Theme of the bar. */
    editorBarTheme: { type: String as PropType<ControlBarSelectItemTheme>, default: "subtle" },
  },
  emits: {
    valueChange: (_html: string, _text: string) => true,
    "update:value": (_html: string) => true,
    focus: (_event: FocusEvent) => true,
    blur: (_event: FocusEvent) => true,
  },
  slots: Object as SlotsType<Omit<FieldSlots, "leading" | "trailing">>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    const generated = useId();
    const editor = shallowRef<HTMLDivElement | null>(null);
    const anchor = shallowRef<HTMLElement | null>(null);
    let savedRange: Range | null = null;
    const text = ref("");
    const active = ref<Partial<Record<RichTextCommand, boolean>>>({});
    const blockType = ref<RichTextBlockType>("p");
    const insert = shallowRef<{ kind: RichTextInsert; anchor: HTMLButtonElement } | null>(null);
    const insertUrl = ref("");
    const isReadOnly = () => props.readOnly || normalizeInputState(props.state, part(slots, "error", props.error)) === "read-only";
    provideFieldDisabled(() => normalizeInputState(props.readOnly ? "read-only" : props.state, part(slots, "error", props.error)) === "disabled");
    // This field's own undo history (the browser's is shared by every field on the page).
    let history = emptyRichTextHistory();
    const canUndo = ref(false);
    const canRedo = ref(false);
    // execCommand fires input events of its own; the command records one step when it is done.
    let executing = false;

    const report = () => {
      const el = editor.value;
      if (!el) return;
      cleanRichTextEditor(el);
      const nextText = el.textContent ?? "";
      text.value = nextText;
      emit("valueChange", el.innerHTML, nextText);
      emit("update:value", el.innerHTML);
    };
    const syncHistory = () => {
      canUndo.value = history.index > 0;
      canRedo.value = history.index < history.steps.length - 1;
    };
    const resetHistory = () => {
      const el = editor.value;
      if (!el) return;
      history = startRichTextHistory(el);
      syncHistory();
    };
    const markBefore = () => { if (editor.value) markRichTextBefore(history, editor.value); };
    const record = (typing: string | null) => { if (editor.value && recordRichTextStep(history, editor.value, typing)) syncHistory(); };
    const selectionInEditor = () => {
      const selection = document.getSelection();
      const el = editor.value;
      return selection && selection.rangeCount && el && el.contains(selection.anchorNode) ? selection : null;
    };
    const refreshActive = () => {
      const selection = selectionInEditor();
      if (!selection) return;
      savedRange = selection.getRangeAt(0).cloneRange();
      const state = richTextActiveState(selection, editor.value);
      active.value = state.active;
      blockType.value = state.blockType;
    };
    const travel = (delta: -1 | 1) => {
      const el = editor.value;
      if (!el || isReadOnly() || !travelRichTextHistory(history, el, delta)) return;
      report();
      refreshActive();
      syncHistory();
    };
    const restoreSelection = () => {
      const el = editor.value;
      if (!el) return;
      // Read the saved range before focusing: focus runs refreshActive, which would overwrite it with the caret.
      const range = savedRange;
      el.focus();
      if (range && el.contains(range.startContainer)) { const selection = document.getSelection(); selection?.removeAllRanges(); selection?.addRange(range); }
    };
    const exec = (command: string, argument?: string) => {
      restoreSelection();
      if (!history.marked) markBefore();
      executing = true;
      try {
        document.execCommand("styleWithCSS", false, "false");
        document.execCommand("defaultParagraphSeparator", false, "p");
        document.execCommand(command, false, argument);
      } finally {
        executing = false;
      }
      report();
      refreshActive();
    };
    const runCommand = (command: RichTextCommand, trigger: HTMLButtonElement) => {
      if (isReadOnly()) return;
      if (command === "undo" || command === "redo") { travel(command === "undo" ? -1 : 1); return; }
      if (command === "link" || command === "image" || command === "video") {
        const selection = selectionInEditor();
        if (selection) savedRange = selection.getRangeAt(0).cloneRange();
        const existing = command === "link" ? (selection?.anchorNode instanceof Element ? selection.anchorNode : selection?.anchorNode?.parentElement)?.closest("a") : null;
        anchor.value = trigger;
        insertUrl.value = existing?.getAttribute("href") ?? "";
        insert.value = insert.value?.kind === command ? null : { kind: command, anchor: trigger };
        return;
      }
      if (command === "clear-format") {
        exec("removeFormat");
        exec("unlink");
        richTextHeadingsToParagraphs(editor.value, savedRange);
        report();
        record(null);
        return;
      }
      const mapped = richTextExec[command];
      if (mapped) { exec(mapped[0], mapped[1]); record(null); }
    };
    const confirmInsert = () => {
      if (!insert.value) return;
      const url = safeRichTextUrl(insertUrl.value);
      const kind = insert.value.kind;
      insert.value = null;
      if (!url) { restoreSelection(); return; }
      if (kind === "link") {
        const collapsed = !savedRange || savedRange.collapsed;
        if (collapsed) exec("insertHTML", richTextInsertHtml("link", url));
        else exec("createLink", url);
        editor.value?.querySelectorAll("a[href]").forEach((a) => { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener noreferrer"); });
        report();
      }
      if (kind === "image" || kind === "video") exec("insertHTML", richTextInsertHtml(kind, url));
      record(null);
    };
    // The browser's Edit menu, context menu and shake-to-undo arrive as historyUndo / historyRedo: use this field's
    // history. Every other edit marks the selection it starts from.
    const handleBeforeInput = (event: InputEvent) => {
      if (event.inputType === "historyUndo" || event.inputType === "historyRedo") {
        event.preventDefault();
        travel(event.inputType === "historyUndo" ? -1 : 1);
        return;
      }
      if (!event.isComposing) markBefore();
    };
    onMounted(() => {
      const el = editor.value;
      el?.addEventListener("beforeinput", handleBeforeInput);
      document.addEventListener("selectionchange", refreshActive);
      // Initial content, and controlled updates that did not come from typing (keeps the caret stable); both start a new
      // history, like setting a textarea's value. Outside HTML is sanitised; HTML the field emitted equals innerHTML.
      watch([() => props.value, () => props.defaultValue], () => {
        const node = editor.value;
        if (!node) return;
        const next = props.value ?? (node.dataset.initialised ? undefined : props.defaultValue ?? "");
        node.dataset.initialised = "true";
        if (next !== undefined && next !== node.innerHTML) { node.innerHTML = sanitizeHtml(next); text.value = node.textContent ?? ""; resetHistory(); }
        else if (history.index < 0) resetHistory();
      }, { immediate: true, flush: "post" });
      // The insert form's URL field takes focus when it opens (React's autoFocus).
      watch(insert, (now, was) => {
        if (!now || was) return;
        void nextTick(() => requestAnimationFrame(() => anchor.value?.closest(".zen-rich-text-field")?.querySelector<HTMLInputElement>(".zen-rich-text-field__insert-form input")?.focus()));
      }, { flush: "post" });
    });
    onBeforeUnmount(() => {
      editor.value?.removeEventListener("beforeinput", handleBeforeInput);
      document.removeEventListener("selectionchange", refreshActive);
    });

    return () => {
      const label = part(slots, "label", props.label);
      const error = part(slots, "error", props.error);
      const helpText = part(slots, "helpText", props.helpText);
      const characterLimit = part(slots, "characterLimit", props.characterLimit) as unknown;
      const size = scaleKey(props.size, inputSizes);
      const id = props.id ?? `zen-rich-text-${generated}`;
      const messageId = `${id}-message`;
      const readOnly = isReadOnly();
      const count = inputCharacterCount(characterLimit, text.value.length, props.maxLength);
      const message = error ?? helpText ?? count;
      const empty = text.value.length === 0 && !editor.value?.querySelector("img, video, li");
      const kind = insert.value?.kind;
      const copy = kind ? { title: t.value.richText[richTextInsertCopy[kind].label], action: t.value.richText[richTextInsertCopy[kind].label], placeholder: richTextInsertCopy[kind].placeholder } : null;
      const cancelInsert = () => { insert.value = null; restoreSelection(); };
      return h("div", { ...dataAttrs(attrs), class: ["zen-rich-text-field", attrs.class], "data-size": size }, [
        // The label names the whole composition, so it sits above the Editor-Bar (Figma's Text-Area has Label=false).
        fieldLabel({ id, label, required: props.required, optional: props.labelOptional, tooltip: part(slots, "labelTooltip", props.labelTooltip), action: part(slots, "labelAction", props.labelAction) }),
        props.editorBar ? h("span", { class: "zen-rich-text-field__bar" }, [
          h(RichTextEditorBar, {
            theme: props.editorBarTheme,
            active: active.value,
            disabled: readOnly || { undo: !canUndo.value, redo: !canRedo.value },
            blockType: blockType.value,
            onBlockTypeChange: (next: RichTextBlockType) => { blockType.value = next; exec("formatBlock", `<${next}>`); record(null); },
            onCommand: runCommand,
            controls: id,
            "aria-label": typeof label === "string" ? t.value.formattingOf(label) : t.value.formatting,
          }),
          h(Popover, {
            class: "zen-rich-text-field__insert",
            open: Boolean(insert.value),
            anchorRef: anchor,
            label: copy?.title,
            onOpenChange: (open: boolean) => { if (!open) insert.value = null; },
            onKeydown: (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); cancelInsert(); } },
          }, () => (copy
            // Not a <form>: the field often sits inside the app's own Form, and forms cannot nest. Enter confirms here and
            // never reaches the outer form (no implicit submit).
            ? h("div", {
              class: "zen-rich-text-field__insert-form", role: "group", "aria-label": copy.title,
              onKeydown: (event: KeyboardEvent) => { if (event.key === "Enter" && (event.target as HTMLElement).tagName === "INPUT") { event.preventDefault(); if (safeRichTextUrl(insertUrl.value)) confirmInsert(); } },
            }, [
              h(InputField, { size: "small", "aria-label": copy.title, placeholder: copy.placeholder, value: insertUrl.value, onInput: (event: Event) => { insertUrl.value = (event.target as HTMLInputElement).value; }, inputMode: "url" }),
              h("span", { class: "zen-rich-text-field__insert-actions" }, [
                h(Button, { type: "button", appearance: "main", level: "tertiary", size: "sm", onClick: cancelInsert }, () => t.value.cancel),
                h(Button, { type: "button", appearance: "main", level: "primary", size: "sm", disabled: !safeRichTextUrl(insertUrl.value), onClick: confirmInsert }, () => copy.action),
              ]),
            ])
            : null)),
        ]) : null,
        fieldShell({ id, messageId, error, helpText, helpTheme: props.helpTheme, helpIcon: props.helpIcon, characterLimit: count, size, state: props.readOnly ? "read-only" : props.state }, h("div", {
          ref: editor,
          id,
          class: `zen-input__native zen-rich-text__editor ${typographyStyles["Body/Base/Medium"]}`,
          contenteditable: readOnly ? "false" : "true",
          role: "textbox",
          "aria-multiline": "true",
          "aria-readonly": readOnly || undefined,
          "aria-required": props.required || undefined,
          "aria-invalid": error ? true : undefined,
          "aria-labelledby": label ? `${id}-label` : undefined,
          "aria-label": label ? undefined : props.placeholder,
          "aria-describedby": message ? messageId : undefined,
          "aria-placeholder": props.placeholder,
          "data-placeholder": props.placeholder,
          "data-empty": empty ? "true" : "false",
          tabIndex: readOnly ? 0 : undefined,
          onInput: (event: Event) => {
            report();
            const input = event as InputEvent;
            if (!executing && !input.isComposing) record(richTextTypingKind(input.inputType));
          },
          onCompositionend: () => record(null),
          onKeyup: refreshActive,
          onMouseup: () => { history.typing = null; refreshActive(); },
          onFocus: (event: FocusEvent) => {
            document.execCommand("defaultParagraphSeparator", false, "p");
            // Start every document inside a paragraph so the first line is a block like the ones after it.
            const el = event.currentTarget as HTMLElement;
            if (!readOnly && !el.firstChild) {
              el.innerHTML = "<p><br></p>";
              const range = document.createRange();
              range.setStart(el.firstChild!, 0);
              range.collapse(true);
              document.getSelection()?.removeAllRanges();
              document.getSelection()?.addRange(range);
            }
            refreshActive();
            emit("focus", event);
          },
          onBlur: (event: FocusEvent) => emit("blur", event),
          onKeydown: (event: KeyboardEvent) => {
            // Moving the caret ends a typing step: the next keystroke starts a new one.
            if (/^(Arrow|Home$|End$|Page)/.test(event.key)) history.typing = null;
            const mod = event.metaKey || event.ctrlKey;
            if (!mod || isReadOnly()) return;
            const key = event.key.toLowerCase();
            if (key === "z" || (key === "y" && event.ctrlKey && !event.metaKey)) { event.preventDefault(); travel(key === "z" && !event.shiftKey ? -1 : 1); return; }
            if (key === "k") { event.preventDefault(); const trigger = (event.currentTarget as HTMLElement).closest(".zen-rich-text-field")?.querySelector<HTMLButtonElement>('.zen-rich-text-field__bar [data-command="link"]'); if (trigger) runCommand("link", trigger); }
            if (key === "s" && event.shiftKey) { event.preventDefault(); exec("strikeThrough"); record(null); }
          },
          onPaste: (event: ClipboardEvent) => {
            // Paste as plain text: keeps foreign styles and scripts out of the document. A paste is a step of its own.
            event.preventDefault();
            markBefore();
            executing = true;
            try {
              document.execCommand("insertText", false, event.clipboardData?.getData("text/plain") ?? "");
            } finally {
              executing = false;
            }
            report();
            record(null);
          },
        })),
      ]);
    };
  },
});
