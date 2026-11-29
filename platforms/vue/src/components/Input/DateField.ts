import { defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, type PropType, type SlotsType, type VNodeChild } from "vue";
import { calendarDay, closePopupOnEscape, dateFieldFocusDay, formatDateFieldText, isDateOutOfRange, parseDateFieldValue, parseTypedDate } from "@zen-ds/core";
import "../../_shared/core-icons";
import { boolAttr } from "../../_shared/attrs";
import { useControllableState } from "../../_shared/controllable";
import { usePhoneSheet } from "../../_shared/phone-sheet";
import { DatePicker } from "../DatePicker/DatePicker";
import { DatePickerSheet } from "../DatePicker/DatePickerSheet";
import { Icon } from "../Icon/Icon";
import { attrOf, callListener, part, passNode, readOnlyAttr } from "./field";
import { commonFieldProps, type FieldSlots } from "./props";
import { forwardField, InputField } from "./Input";

const fieldNodeNames = ["label", "helpText", "labelTooltip", "labelAction", "characterLimit", "error", "leading"];

/**
 * Figma Input page's Date-Field, React: DateField. An InputField that takes MM/DD/YYYY and opens a calendar (APG Date
 * Picker Combobox) when a person tabs to or clicks the field, or presses ArrowDown; never on a script's focus.
 * `value` (v-model:value, the text) or `default-value`; `@value-change` reports the text, `@date-change` the day (or
 * null). `min-date` / `max-date` mark a typed day outside them `aria-invalid`. Attributes and listeners go to the input.
 */
export const DateField = defineComponent({
  name: "DateField",
  inheritAttrs: false,
  props: {
    ...commonFieldProps,
    datePicker: { type: Boolean, default: true },
    /** The calendar's Cancel + Submit: a picked day is a draft until Submit writes it to the field. */
    datePickerActions: { type: Boolean, default: false },
    /** Earliest day the calendar lets people pick; a typed day before it is kept and marked `aria-invalid`. */
    minDate: { type: Date },
    /** Latest day the calendar lets people pick; a typed day after it is kept and marked `aria-invalid`. */
    maxDate: { type: Date },
    /** The day the calendar treats as today. Default: the device clock. */
    today: { type: Date },
  },
  emits: {
    valueChange: (_value: string) => true,
    "update:value": (_value: string) => true,
    dateChange: (_date: Date | null) => true,
  },
  slots: Object as SlotsType<FieldSlots>,
  setup(props, { attrs, slots, emit }) {
    const open = ref(false);
    const root = shallowRef<HTMLElement | null>(null);
    // Closing returns focus to the input; that focus must not re-open the picker.
    let closing = false;
    const close = () => { closing = true; open.value = false; requestAnimationFrame(() => { closing = false; }); };
    // The calendar opens when a person moves to the field (Tab) or clicks it, never on a script's focus. A Tab keydown
    // marks the task it runs in; the focus it moves arrives in that same task, before the timer clears the mark.
    let tabbing = false;
    let tabTimer = 0;
    const handleTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      tabbing = true;
      window.clearTimeout(tabTimer);
      tabTimer = window.setTimeout(() => { tabbing = false; }, 0);
    };
    onMounted(() => (root.value?.ownerDocument ?? document).addEventListener("keydown", handleTab, true));
    onBeforeUnmount(() => { (root.value?.ownerDocument ?? document).removeEventListener("keydown", handleTab, true); window.clearTimeout(tabTimer); });
    const canOpen = () => !readOnlyAttr(attrs) && props.state !== "read-only" && !boolAttr(attrs.disabled) && props.state !== "disabled";
    // Phones get the Date-Picker/Mobile sheet instead of the desktop popover; a modal sheet opens on a tap or ArrowDown.
    const phone = usePhoneSheet(root, () => open.value);
    const value = useControllableState<unknown>(() => attrs.value, String(attrOf(attrs, "defaultValue", "default-value") ?? ""));
    const parsed = () => parseDateFieldValue(value.current.value);
    // Typing reports the date too: a complete, real MM/DD/YYYY gives that day; emptying the field or breaking a complete
    // date gives null (once, not on every keystroke of a half-typed date).
    const initial = parsed();
    let typedDate: number | null = initial ? calendarDay(initial) : null;
    const reportText = (text: string) => { emit("valueChange", text); emit("update:value", text); };
    /** A day picked in the calendar: the field's text, dateChange and valueChange. */
    const handleDateChange = (date: Date | null) => {
      const text = date ? formatDateFieldText(date) : null;
      if (text) value.set(text);
      typedDate = date ? calendarDay(date) : null;
      emit("dateChange", date);
      if (text) reportText(text);
      close();
    };
    const onInput = (event: Event) => {
      const text = (event.target as HTMLInputElement).value;
      value.set(text);
      callListener(attrs.onInput, event);
      const date = parseTypedDate(text);
      const day = date ? calendarDay(date) : null;
      if (day !== typedDate) { typedDate = day; emit("dateChange", date); }
    };
    const onFocus = (event: FocusEvent) => {
      if (canOpen() && tabbing && !closing && !phone.value) open.value = true;
      callListener(attrs.onFocus, event);
    };
    const onKeydown = (event: KeyboardEvent) => {
      callListener(attrs.onKeydown, event);
      // The calendar opens on Tab focus or a click, so focus is usually still here: Escape closes the calendar only.
      if (open.value && props.datePicker && !event.defaultPrevented) closePopupOnEscape(event, close);
      // APG Date Picker Combobox: ArrowDown opens the calendar and moves focus into its grid.
      if (props.datePicker && canOpen() && event.key === "ArrowDown" && !event.defaultPrevented) {
        event.preventDefault();
        open.value = true;
        const focusDay = (tries: number) => requestAnimationFrame(() => {
          const day = dateFieldFocusDay(root.value);
          if (day) day.focus({ preventScroll: true });
          else if (tries > 0) focusDay(tries - 1);
        });
        focusDay(3);
      }
    };
    return () => {
      const date = parsed();
      const outOfRange = isDateOutOfRange(value.current.value, date, props.minDate, props.maxDate);
      const forwarded = forwardField(props, slots, fieldNodeNames);
      const { class: className, value: _value, defaultValue: _defaultValue, "default-value": _default, onInput: _onInput, onFocus: _onFocus, onKeydown: _onKeydown, ...rest } = attrs;
      const fieldProps: Record<string, unknown> = {
        ...rest,
        ...forwarded.props,
        labelOptional: props.labelOptional, helpTheme: props.helpTheme, helpIcon: props.helpIcon, size: props.size, state: props.state, layout: props.layout,
        class: className,
        value: value.current.value,
        type: "text",
        // English on purpose: the placeholder shows the only typed format the field reads (US MM/DD/YYYY).
        placeholder: attrs.placeholder ?? "MM/DD/YYYY",
        // APG Date Picker Combobox: the field is a combobox that opens a calendar dialog (a caller's own values win).
        role: attrs.role ?? (props.datePicker ? "combobox" : undefined),
        "aria-haspopup": attrs["aria-haspopup"] ?? (props.datePicker ? "dialog" : undefined),
        "aria-expanded": attrs["aria-expanded"] ?? (props.datePicker ? open.value : undefined),
        onFocus,
        onKeydown,
        onInput,
        onValueChange: reportText,
        "aria-invalid": attrs["aria-invalid"] ?? (outOfRange || undefined),
      };
      const fieldSlots: Record<string, () => VNodeChild> = { ...forwarded.slots };
      passNode(fieldProps, fieldSlots, "trailing", part(slots, "trailing", props.trailing) ?? h(Icon, { name: "icon-calendar-line", size: "sm", class: "zen-input__picker-icon" }));
      return h("div", {
        class: "zen-date-field",
        ref: root,
        // Like SelectField, a click anywhere in the box (text, padding, calendar icon) opens the picker — including after
        // Escape or a pick, when the input kept focus and no new focus event fires. Own buttons keep their action.
        onClick: (event: MouseEvent) => {
          const target = event.target as Element;
          if (!canOpen() || !target.closest(".zen-input__control") || target.closest("button, a[href]")) return;
          open.value = true;
        },
      }, [
        h(InputField, fieldProps, fieldSlots),
        // With datePickerActions a pick is a draft: Submit writes it (apply), Cancel and Escape keep the field's date.
        props.datePicker && phone.value
          ? h(DatePickerSheet, {
            open: open.value, onOpenChange: (next: boolean) => { if (!next) close(); },
            title: typeof props.label === "string" ? props.label : undefined,
            value: date, onApply: (picked: Date | null) => handleDateChange(picked),
            minDate: props.minDate, maxDate: props.maxDate, today: props.today,
          })
          : props.datePicker
            ? h(DatePicker, {
              open: open.value, value: date,
              ...(props.datePickerActions ? { onApply: (picked: Date | null) => handleDateChange(picked) } : { onValueChange: handleDateChange }),
              onClose: close, anchorRef: root, showActions: props.datePickerActions,
              minDate: props.minDate, maxDate: props.maxDate, today: props.today,
            })
            : null,
      ]);
    };
  },
});
