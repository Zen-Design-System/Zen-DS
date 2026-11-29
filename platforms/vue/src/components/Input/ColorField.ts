import { defineComponent, h, ref, shallowRef, type PropType, type SlotsType, type VNodeChild } from "vue";
import { closePopupOnEscape, colorFieldPickerArea, colorFieldSwatchSize, colorFieldWholeHex, inputSizes, normalizeHex, scaleKey, type ColorFormat } from "@zen-ds/core";
import { boolAttr } from "../../_shared/attrs";
import { useControllableState } from "../../_shared/controllable";
import { ColorPicker } from "../ColorPicker/ColorPicker";
import { ColorSwatch } from "../ColorSwatch/ColorSwatch";
import { callListener, part, passNode, readOnlyAttr } from "./field";
import { commonFieldProps, type FieldSlots } from "./props";
import { forwardField, InputField } from "./Input";

/** No `leading`: the swatch is the field's leading (React: `Omit<InputFieldProps, "leading">`). */
const { leading: _leading, ...colorFieldProps } = commonFieldProps;

const fieldNodeNames = ["label", "helpText", "labelTooltip", "labelAction", "characterLimit", "error"];

/**
 * Figma Input/Color-Field (15660:8643), React: ColorField. Pick or type any colour: the Text-Field anatomy with a
 * ColorSwatch before the hex (after it with `layout="inline"`), sized to the field's leading icon. A click in the field
 * or ArrowDown opens ColorPicker under it (State=Focused while open; ArrowDown focuses its Saturation area); Escape
 * closes it and leaves focus in the field. Typing edits the hex: six digits apply at once, a shorter one on Enter or
 * blur, anything else goes back to the colour. `value` (v-model:value, `"#RRGGBB"`) or `default-value`;
 * `@value-change` reports each new complete colour. Attributes and listeners go to the input, `class` to the field root.
 */
export const ColorField = defineComponent({
  name: "ColorField",
  inheritAttrs: false,
  props: {
    ...colorFieldProps,
    /** The colour as a hex value (`"#1F6FEB"`; 3-digit and lowercase are read too), controlled. */
    value: { type: String, default: undefined },
    /** The first colour when uncontrolled. */
    defaultValue: { type: String, default: undefined },
    /** Open ColorPicker under the field (default true) on a click in the field or ArrowDown; false: a hex field with its swatch. */
    colorPicker: { type: Boolean, default: true },
    /** The Format the picker opens on: `hex` (default), `rgb`, `hsl` or `hsb`; the person can switch it there. */
    pickerFormat: { type: String as PropType<ColorFormat> },
    /** Saved colours in the picker, as hex values (Figma Color-Picker `Saved`). */
    savedColors: { type: Array as PropType<string[]> },
  },
  emits: {
    valueChange: (_value: string) => true,
    "update:value": (_value: string) => true,
  },
  slots: Object as SlotsType<Omit<FieldSlots, "leading">>,
  setup(props, { attrs, slots, emit }) {
    const open = ref(false);
    const root = shallowRef<HTMLElement | null>(null);
    // Closing returns focus to the input; that click or focus must not re-open the picker.
    let closing = false;
    const close = () => { closing = true; open.value = false; requestAnimationFrame(() => { closing = false; }); };
    const canOpen = () => props.colorPicker && !readOnlyAttr(attrs) && props.state !== "read-only" && !boolAttr(attrs.disabled) && props.state !== "disabled";
    const hex = useControllableState<string>(
      () => (props.value === undefined ? undefined : normalizeHex(props.value) ?? ""),
      normalizeHex(props.defaultValue ?? "") ?? "",
      (next) => { emit("valueChange", next); emit("update:value", next); },
    );
    // What the person is typing, until it is a colour (then it applies) or they leave the field.
    const draft = ref<string | null>(null);
    const finishDraft = () => {
      if (draft.value === null) return;
      const next = normalizeHex(draft.value);
      if (next) hex.set(next);
      draft.value = null;
    };
    const onValueChange = (text: string) => {
      draft.value = text;
      // Six digits are a whole colour: apply at once, so the swatch and the open picker follow the typing.
      if (colorFieldWholeHex(text)) hex.set(normalizeHex(text)!);
    };
    const onBlur = (event: FocusEvent) => { finishDraft(); callListener(attrs.onBlur, event); };
    const onKeydown = (event: KeyboardEvent) => {
      callListener(attrs.onKeydown, event);
      if (event.defaultPrevented) return;
      if (event.key === "Enter" && draft.value !== null) { event.preventDefault(); finishDraft(); return; }
      if (open.value && closePopupOnEscape(event, close)) return;
      // ArrowDown opens the picker and moves focus to its Saturation area.
      if (canOpen() && event.key === "ArrowDown") {
        event.preventDefault();
        open.value = true;
        const focusArea = (tries: number) => requestAnimationFrame(() => {
          const area = colorFieldPickerArea(root.value);
          if (area) area.focus({ preventScroll: true });
          else if (tries > 0) focusArea(tries - 1);
        });
        focusArea(3);
      }
    };
    return () => {
      const current = hex.current.value;
      const sizeKey = scaleKey(props.size, inputSizes);
      const swatch = h(ColorSwatch, { color: normalizeHex(draft.value ?? "") ?? (current || "transparent"), size: colorFieldSwatchSize(sizeKey) });
      const inline = props.layout === "inline";
      const forwarded = forwardField(props, slots, fieldNodeNames);
      // The field's own spellcheck and autocomplete win, as React sets them after the caller's props.
      const { class: className, onKeydown: _onKeydown, onBlur: _onBlur, spellcheck: _spellcheck, spellCheck: _spellCheck, autocomplete: _autocomplete, autoComplete: _autoComplete, ...rest } = attrs;
      const fieldProps: Record<string, unknown> = {
        ...rest,
        ...forwarded.props,
        labelOptional: props.labelOptional, helpTheme: props.helpTheme, helpIcon: props.helpIcon, size: props.size, layout: props.layout,
        state: open.value && canOpen() ? "focused" : props.state,
        class: className,
        type: "text",
        value: draft.value ?? current,
        placeholder: attrs.placeholder ?? "#000000",
        spellcheck: false,
        autocomplete: "off",
        // APG combobox that opens a dialog (as DateField); a caller's own values win.
        role: attrs.role ?? (props.colorPicker ? "combobox" : undefined),
        "aria-haspopup": attrs["aria-haspopup"] ?? (props.colorPicker ? "dialog" : undefined),
        "aria-expanded": attrs["aria-expanded"] ?? (props.colorPicker ? open.value : undefined),
        onValueChange,
        onBlur,
        onKeydown,
      };
      const fieldSlots: Record<string, () => VNodeChild> = { ...forwarded.slots };
      passNode(fieldProps, fieldSlots, "leading", inline ? undefined : swatch);
      passNode(fieldProps, fieldSlots, "trailing", inline ? swatch : part(slots, "trailing", props.trailing));
      return h("div", {
        class: "zen-color-field",
        ref: root,
        // Like DateField, a click anywhere in the box (text, padding, swatch) opens the picker; own buttons keep their action.
        onClick: (event: MouseEvent) => {
          const target = event.target as Element;
          if (!canOpen() || closing || !target.closest(".zen-input__control") || target.closest("button, a[href]")) return;
          open.value = true;
        },
      }, [
        h(InputField, fieldProps, fieldSlots),
        props.colorPicker
          ? h(ColorPicker, {
            open: open.value,
            value: current || "#000000",
            onValueChange: (next: string) => { draft.value = null; hex.set(next); },
            onClose: close,
            anchorRef: root,
            defaultFormat: props.pickerFormat,
            savedColors: props.savedColors,
            "aria-label": typeof props.label === "string" ? props.label : undefined,
          })
          : null,
      ]);
    };
  },
});
