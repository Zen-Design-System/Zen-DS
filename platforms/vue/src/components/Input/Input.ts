import { defineComponent, h, nextTick, onMounted, ref, shallowRef, useId, watch, type PropType, type SlotsType, type VNodeChild } from "vue";
import {
  headingFieldClass, headingFieldPasteText, inputCharacterCount, inputDescribedBy, inputFieldStateFrom, inputFieldTextStyle, inputSizes,
  normalizeInputState, numberFieldModel, parseNumberFieldText, scaleKey, textAreaTextStyle,
  type HeadingInputSize, type TextAreaSize,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { boolAttr } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { useControllableState } from "../../_shared/controllable";
import { provideFieldDisabled } from "../../_shared/field-disabled";
import { IconButton } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { attrOf, callListener, controlAttrs, defaultValueAttr, fieldShell, part, passNode, readOnlyAttr } from "./field";
import { commonFieldProps, type FieldSlots } from "./props";

export {
  headingInputSizes, inputLayouts, inputSizes, inputStates, richTextBlockTypeOptions as richTextBlockTypes,
  type ControlBarSelectItemState, type ControlBarSelectItemTheme, type HeadingInputSize, type InputConditionState, type InputContentState,
  type InputHelpTheme, type InputLayout, type InputSize, type InputState, type RichTextBlockType, type RichTextCommand, type TextAreaSize,
} from "@zen-ds/core";
export { ControlBarSelectItem, InputConditionItem, InputConditions, InputContent, InputHelpText, InputLabel, InputLeadingTrailing, type InputLeadingTrailingOption } from "./InputParts";
export { SelectField, type SelectFieldOption } from "./SelectField";
export { AutocompleteField, type AutocompleteOption } from "./AutocompleteField";
export { DateField } from "./DateField";
export { ColorField } from "./ColorField";
export { RichTextEditorBar, RichTextField } from "./RichText";

/** TextAreaField has no `layout` (Figma's Text-Area is always stacked). */
const { layout: _layout, ...textAreaFieldProps } = commonFieldProps;

const text = (value: unknown) => (value === undefined || value === null ? undefined : String(value));

/**
 * One text control's value as React's input keeps it: `value` in attrs makes it controlled (the prop wins, and the DOM
 * goes back to it when the parent keeps its value), else the field keeps the typed text, seeded from `default-value`.
 */
function useTextValue(attrs: Record<string, unknown>) {
  const own = ref<string | undefined>(text(defaultValueAttr(attrs)));
  const controlled = () => attrs.value !== undefined;
  /** What the control shows (undefined: no value attribute, as React's uncontrolled field without a default). */
  const shown = () => (controlled() ? (attrs.value as string | number) : own.value);
  const length = () => String((controlled() ? attrs.value : own.value) ?? "").length;
  /**
   * After a native input and its listeners: keep the text, or put the controlled value back once the parent has had its
   * say. Called last, so the parent's update is already queued and this check runs after it has rendered (a check
   * queued first would reset the text, and the caret, before the new value lands).
   */
  const typed = (target: HTMLInputElement | HTMLTextAreaElement) => {
    if (!controlled()) { own.value = target.value; return; }
    void nextTick(() => { const value = String(attrs.value ?? ""); if (controlled() && target.value !== value) target.value = value; });
  };
  return { shown, length, typed, controlled };
}

/** The field props' node parts: each slot wins over its prop. */
const fieldParts = (props: { label?: unknown; helpText?: unknown; labelTooltip?: unknown; labelAction?: unknown; characterLimit?: unknown; error?: unknown; leading?: unknown; trailing?: unknown }, slots: Record<string, (() => VNodeChild) | undefined>) => ({
  label: part(slots, "label", props.label),
  helpText: part(slots, "helpText", props.helpText),
  labelTooltip: part(slots, "labelTooltip", props.labelTooltip),
  labelAction: part(slots, "labelAction", props.labelAction),
  characterLimit: part(slots, "characterLimit", props.characterLimit) as unknown,
  error: part(slots, "error", props.error),
  leading: part(slots, "leading", props.leading),
  trailing: part(slots, "trailing", props.trailing),
});

/**
 * Figma Input/Text-Field, React: InputField. Label → Field → Help-Text around a native `<input>`: every attribute and
 * listener but `class` goes to the input (`placeholder`, `type`, `maxlength`, `@input`…), `class` to the root.
 * `value` (or `v-model:value`) controls it, `default-value` seeds it; `@value-change` reports the text on every change.
 * Node props (label, helpText, error, labelAction, labelTooltip, characterLimit, leading, trailing) take text or the
 * slot of the same name; `leading` / `trailing` also take an icon name.
 */
export const InputField = defineComponent({
  name: "InputField",
  inheritAttrs: false,
  props: commonFieldProps,
  emits: {
    valueChange: (_value: string) => true,
    "update:value": (_value: string) => true,
  },
  slots: Object as SlotsType<FieldSlots>,
  setup(props, { attrs, slots, emit }) {
    const generated = useId();
    const value = useTextValue(attrs);
    const disabledAttr = () => boolAttr(attrs.disabled);
    provideFieldDisabled(() => normalizeInputState(inputFieldStateFrom(props.state, disabledAttr(), readOnlyAttr(attrs)), part(slots, "error", props.error)) === "disabled");
    const onInput = (event: Event) => {
      const target = event.target as HTMLInputElement;
      const next = target.value;
      callListener(attrs.onInput, event);
      emit("valueChange", next);
      emit("update:value", next);
      value.typed(target);
    };
    return () => {
      const parts = fieldParts(props, slots);
      const size = scaleKey(props.size, inputSizes);
      const id = (attrs.id as string | undefined) ?? `zen-input-${generated}`;
      const messageId = `${id}-message`;
      const count = inputCharacterCount(parts.characterLimit, value.length(), attrOf(attrs, "maxLength", "maxlength") as number | undefined);
      const message = parts.error ?? parts.helpText ?? count;
      const readOnly = readOnlyAttr(attrs);
      const disabled = disabledAttr();
      const required = boolAttr(attrs.required);
      const resolved = normalizeInputState(props.state, parts.error);
      const { onInput: _onInput, ...rest } = controlAttrs(attrs);
      return fieldShell({
        id, messageId, ...parts, characterLimit: count, labelOptional: props.labelOptional, required, helpTheme: props.helpTheme, helpIcon: props.helpIcon,
        size, state: inputFieldStateFrom(props.state, disabled, readOnly), layout: props.layout, className: attrs.class,
      }, h("input", {
        ...rest,
        value: value.shown(),
        onInput,
        id,
        class: `zen-input__native ${inputFieldTextStyle(size)}`,
        required,
        disabled: disabled || resolved === "disabled",
        readOnly: readOnly || resolved === "read-only",
        // `error` makes it invalid; without one, an explicit aria-invalid (DateField's out-of-range flag) stays.
        "aria-invalid": parts.error ? true : attrs["aria-invalid"],
        "aria-describedby": inputDescribedBy(attrs["aria-describedby"] as string | undefined, message ? messageId : undefined),
      }));
    };
  },
});

/**
 * Figma Input/Text-Area, React: TextAreaField. InputField's anatomy around a native `<textarea>` (`rows`, default 4);
 * the same attributes, value and slots as InputField, without `layout`.
 */
export const TextAreaField = defineComponent({
  name: "TextAreaField",
  inheritAttrs: false,
  props: {
    ...textAreaFieldProps,
    /** Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<TextAreaSize>, default: "md" },
    rows: { type: [Number, String] as PropType<number | string>, default: 4 },
  },
  emits: {
    valueChange: (_value: string) => true,
    "update:value": (_value: string) => true,
  },
  slots: Object as SlotsType<FieldSlots>,
  setup(props, { attrs, slots, emit }) {
    const generated = useId();
    const value = useTextValue(attrs);
    provideFieldDisabled(() => normalizeInputState(inputFieldStateFrom(props.state, boolAttr(attrs.disabled), readOnlyAttr(attrs)), part(slots, "error", props.error)) === "disabled");
    const onInput = (event: Event) => {
      const target = event.target as HTMLTextAreaElement;
      const next = target.value;
      callListener(attrs.onInput, event);
      emit("valueChange", next);
      emit("update:value", next);
      value.typed(target);
    };
    return () => {
      const parts = fieldParts(props, slots);
      const size = scaleKey(props.size, inputSizes);
      const id = (attrs.id as string | undefined) ?? `zen-text-area-${generated}`;
      const messageId = `${id}-message`;
      const count = inputCharacterCount(parts.characterLimit, value.length(), attrOf(attrs, "maxLength", "maxlength") as number | undefined);
      const message = parts.error ?? parts.helpText ?? count;
      const readOnly = readOnlyAttr(attrs);
      const disabled = boolAttr(attrs.disabled);
      const resolved = normalizeInputState(props.state, parts.error);
      const { onInput: _onInput, ...rest } = controlAttrs(attrs);
      return fieldShell({
        id, messageId, ...parts, characterLimit: count, labelOptional: props.labelOptional, required: boolAttr(attrs.required), helpTheme: props.helpTheme, helpIcon: props.helpIcon,
        size, state: inputFieldStateFrom(props.state, disabled, readOnly), className: attrs.class,
      }, h("textarea", {
        ...rest,
        value: value.shown(),
        onInput,
        id,
        rows: props.rows,
        class: `zen-input__native zen-input__native--textarea ${textAreaTextStyle(size)}`,
        required: boolAttr(attrs.required),
        disabled: disabled || resolved === "disabled",
        readOnly: readOnly || resolved === "read-only",
        "aria-invalid": parts.error ? true : undefined,
        "aria-describedby": inputDescribedBy(attrs["aria-describedby"] as string | undefined, message ? messageId : undefined),
      }));
    };
  },
});

/** The field props a wrapper hands on to the InputField it draws (React spreads them), with node slots kept as slots. */
export function forwardField(props: Record<string, unknown>, slots: Record<string, (() => VNodeChild) | undefined>, names: string[]) {
  const out: Record<string, unknown> = {};
  const outSlots: Record<string, () => VNodeChild> = {};
  for (const name of names) {
    const content = part(slots, name, props[name]);
    if (content === undefined) continue;
    if (slots[name]) outSlots[name] = () => content;
    else out[name] = content;
  }
  return { props: out, slots: outSlots };
}

const fieldNodeNames = ["label", "helpText", "labelTooltip", "labelAction", "characterLimit", "error"];

/**
 * Figma Input/Number-Align-Left and Number-Align-Center, React: NumberField. A spinbutton with Button/Icon-Main 2XSmall
 * steppers after or around the value (`align`). `value` (v-model:value, a number or null) or `default-value`; `min`,
 * `max`, `step`. Keyboard: ↑/↓ step; Enter and blur clamp typed text. Read-only hides the steppers; disabled keeps them,
 * disabled. Attributes and listeners go to the input, as InputField's.
 */
export const NumberField = defineComponent({
  name: "NumberField",
  inheritAttrs: false,
  props: {
    ...commonFieldProps,
    /** Figma Input/Number-Align-Left (steppers trailing) or Number-Align-Center (− value +). */
    align: { type: String as PropType<"left" | "center">, default: "left" },
    value: { type: Number as PropType<number | null>, default: undefined },
    defaultValue: { type: Number as PropType<number | null>, default: null },
    min: { type: Number },
    max: { type: Number },
    step: { type: Number, default: 1 },
    /** Accessible name of the − stepper. Default: the locale's "Decrease". */
    decrementLabel: { type: String },
    /** Accessible name of the + stepper. Default: the locale's "Increase". */
    incrementLabel: { type: String },
  },
  emits: {
    valueChange: (_value: number | null) => true,
    "update:value": (_value: number | null) => true,
  },
  slots: Object as SlotsType<FieldSlots>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    // `null` is a controlled empty field; valueChange fires only when the number changes.
    const number = useControllableState<number | null>(() => props.value, props.defaultValue, (next) => {
      emit("valueChange", next);
      emit("update:value", next);
    });
    const draft = ref<string | null>(null);
    const model = () => numberFieldModel({ current: number.current.value, min: props.min, max: props.max, step: props.step });
    const commit = (next: number | null) => {
      const resolved = model().resolve(next);
      draft.value = null;
      number.set(resolved);
    };
    const bump = (direction: 1 | -1) => commit(model().stepped(direction));
    const isReadOnly = () => readOnlyAttr(attrs) || props.state === "read-only";
    const isDisabled = () => boolAttr(attrs.disabled) || props.state === "disabled";
    // Steppers are pointer affordances; keyboard users step with ↑/↓ on the spinbutton itself.
    const stepper = (direction: 1 | -1) => {
      const { atMin, atMax } = model();
      return h(IconButton, {
        appearance: "main", level: "tertiary", size: "2xs", tabIndex: -1, class: "zen-number__stepper",
        "aria-label": direction > 0 ? props.incrementLabel ?? t.value.increase : props.decrementLabel ?? t.value.decrease,
        disabled: isDisabled() || (direction > 0 ? atMax : atMin),
        onMousedown: (event: MouseEvent) => event.preventDefault(),
        onClick: () => bump(direction),
      }, { icon: () => h(Icon, { name: direction > 0 ? "icon-plus-line" : "icon-minus-line" }) });
    };
    const onInput = (event: Event) => {
      const target = event.target as HTMLInputElement;
      draft.value = target.value;
      const parsed = parseNumberFieldText(target.value);
      if (parsed !== null && !Number.isNaN(parsed)) number.set(parsed === 0 ? 0 : parsed); // "-0" is 0: no change reported
      callListener(attrs.onInput, event);
    };
    const onKeydown = (event: KeyboardEvent) => {
      callListener(attrs.onKeydown, event);
      if (event.defaultPrevented || isReadOnly() || isDisabled()) return;
      if (event.key === "ArrowUp" || event.key === "ArrowDown") { event.preventDefault(); bump(event.key === "ArrowUp" ? 1 : -1); }
      if (event.key === "Enter" && draft.value !== null) commit(parseNumberFieldText(draft.value));
    };
    const onBlur = (event: FocusEvent) => {
      if (draft.value !== null) commit(parseNumberFieldText(draft.value));
      callListener(attrs.onBlur, event);
    };
    return () => {
      const current = number.current.value;
      const { min, max } = props;
      const readOnly = isReadOnly();
      const disabled = isDisabled();
      const forwarded = forwardField(props, slots, fieldNodeNames);
      const leading = part(slots, "leading", props.leading);
      const trailing = part(slots, "trailing", props.trailing);
      const fieldProps: Record<string, unknown> = {
        ...controlAttrs(attrs, "disabled", "onInput", "onKeydown", "onBlur"),
        ...forwarded.props,
        labelOptional: props.labelOptional, helpTheme: props.helpTheme, helpIcon: props.helpIcon, size: props.size, layout: props.layout,
        type: "text",
        inputMode: model().inputMode,
        role: "spinbutton",
        "aria-valuenow": current ?? undefined,
        "aria-valuemin": min,
        "aria-valuemax": max,
        state: disabled ? "disabled" : readOnly ? "read-only" : props.state,
        readOnly,
        disabled,
        class: ["zen-number", attrs.class],
        "data-align": props.align,
        value: draft.value ?? (current === null ? "" : String(current)),
        onInput, onKeydown, onBlur,
      };
      const fieldSlots: Record<string, () => VNodeChild> = { ...forwarded.slots };
      passNode(fieldProps, fieldSlots, "leading", !readOnly && props.align === "center" ? stepper(-1) : leading);
      passNode(fieldProps, fieldSlots, "trailing", readOnly ? trailing : props.align === "center" ? stepper(1) : h("span", { class: "zen-number__steppers" }, [stepper(-1), stepper(1)]));
      return h(InputField, fieldProps, fieldSlots);
    };
  },
});

/**
 * Figma Input/Heading (694:13062), React: HeadingField. An inline-editable heading (no field chrome), Heading/1–3
 * (`heading-size`). One line by default; `multiline` wraps long headings in a `<textarea>` that grows with them (Enter
 * never adds a line break, pasted breaks become spaces). Attributes and listeners go to the native control, `class` to
 * the root; `@value-change` reports the text.
 */
export const HeadingField = defineComponent({
  name: "HeadingField",
  inheritAttrs: false,
  props: {
    /** Heading/1–3 text style. */
    headingSize: { type: String as PropType<HeadingInputSize>, default: "h3" },
    /** Long headings wrap and the field grows with them (Figma Status=Inputted-Multi-Line). */
    multiline: { type: Boolean, default: false },
    /** Deterministic Figma Status for matrices; native hover/focus still apply. */
    status: { type: String as PropType<"default" | "hover" | "focus" | "typing" | "inputted-single-line" | "inputted-multi-line" | "inputted-hover"> },
  },
  emits: {
    valueChange: (_value: string) => true,
    "update:value": (_value: string) => true,
  },
  setup(props, { attrs, emit }) {
    const t = useZenLabels();
    const value = useTextValue(attrs);
    const node = shallowRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
    // multiline: the one-row textarea grows to its wrapped text on every value, size and width change, and once the
    // web font has loaded (the line breaks move with the glyph widths).
    const fit = () => {
      const element = node.value;
      if (!(element instanceof HTMLTextAreaElement)) return;
      element.style.height = "auto";
      element.style.height = `${element.scrollHeight}px`;
    };
    onMounted(() => {
      watch([() => props.multiline, () => props.headingSize, () => props.status, () => attrs.value], fit, { flush: "post", immediate: true });
      watch(() => props.multiline, (multiline, _was, onCleanup) => {
        const element = node.value;
        if (!multiline || !element) return;
        void document.fonts?.ready.then(fit);
        if (typeof ResizeObserver === "undefined") return;
        let width = element.offsetWidth;
        const observer = new ResizeObserver(() => {
          if (element.offsetWidth === width) return;
          width = element.offsetWidth;
          fit();
        });
        observer.observe(element);
        onCleanup(() => observer.disconnect());
      }, { flush: "post", immediate: true });
    });
    const report = (event: Event) => {
      const target = event.target as HTMLInputElement | HTMLTextAreaElement;
      const next = target.value;
      callListener(attrs.onInput, event);
      emit("valueChange", next);
      emit("update:value", next);
      value.typed(target);
    };
    return () => {
      const placeholder = (attrs.placeholder as string | undefined) ?? t.value.heading;
      const shared = { ref: node, placeholder, class: headingFieldClass(props.headingSize), value: value.shown() };
      let field;
      if (props.multiline) {
        const { onInput: _onInput, onKeydown, onPaste, rows: _rows, cols: _cols, wrap: _wrap, ...rest } = controlAttrs(attrs);
        field = h("textarea", {
          ...rest, readOnly: readOnlyAttr(attrs) || undefined, ...shared, rows: 1,
          onInput: (event: Event) => { report(event); fit(); },
          onKeydown: (event: KeyboardEvent) => {
            callListener(onKeydown, event);
            // A heading is one paragraph: Enter never adds a line break (an IME keeps its own Enter).
            if (!event.defaultPrevented && event.key === "Enter" && !event.isComposing) event.preventDefault();
          },
          onPaste: (event: ClipboardEvent) => {
            callListener(onPaste, event);
            const pasted = event.clipboardData?.getData("text/plain") ?? "";
            if (event.defaultPrevented || !/[\r\n]/.test(pasted)) return;
            // Pasted line breaks become spaces, so the heading stays one paragraph.
            event.preventDefault();
            const clean = headingFieldPasteText(pasted);
            if (!document.execCommand("insertText", false, clean)) {
              const element = event.currentTarget as HTMLTextAreaElement;
              element.setRangeText(clean, element.selectionStart, element.selectionEnd, "end");
              element.dispatchEvent(new Event("input", { bubbles: true }));
            }
          },
        });
      } else {
        const { onInput: _onInput, ...rest } = controlAttrs(attrs);
        field = h("input", { ...rest, readOnly: readOnlyAttr(attrs) || undefined, ...shared, onInput: report });
      }
      return h("div", { class: ["zen-heading-field", attrs.class], "data-size": props.headingSize, "data-status": props.status }, [field]);
    };
  },
});
