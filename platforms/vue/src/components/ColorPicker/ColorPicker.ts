import { computed, defineComponent, getCurrentInstance, h, onBeforeUnmount, onMounted, ref, shallowRef, watch, type PropType } from "vue";
import {
  colorPickerAnchorBox, colorPickerArea, colorPickerAreaKey, colorPickerAreaPoint, colorPickerChannels, colorPickerDefaultValue, colorPickerFormatOptions,
  colorPickerInitialHsb, colorPickerIsOutside, colorPickerKeepHue, colorPickerReturnTarget, colorPickerRoot, colorPickerSaved, colorPickerSavedLabelClass,
  colorPickerSavedOptions, colorPickerValue, hexToHsb, hsbToHex, parseChannel,
  type AnchoredStyle, type ColorFormat, type Hsb,
} from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { useControllableState } from "../../_shared/controllable";
import { resolveElement, type ElementSource } from "../../_shared/element-ref";
import { ColorSelector } from "../ColorSelector/ColorSelector";
import { InputField } from "../Input/Input";
import { SelectField } from "../Input/SelectField";
import { useAnchoredPosition } from "../Popover/useAnchoredPosition";
import { useExclusivePopover } from "../Popover/useExclusivePopover";
import { Slider } from "../Slider/Slider";

export { colorFormats, type ColorFormat } from "@zen-ds/core";

const handler = <T extends (...args: never[]) => unknown>() => ({ type: Function as PropType<T> });

/** A style object as React writes it: number offsets in px (the anchored placement's). */
const px = (value: number | "auto" | undefined) => (typeof value === "number" ? `${value}px` : value);
const placementStyle = (style: AnchoredStyle | undefined) => (style
  ? { top: px(style.top), bottom: px(style.bottom), left: px(style.left), right: px(style.right), ...(style["--zen-anchor-width"] ? { "--zen-anchor-width": style["--zen-anchor-width"] } : null) }
  : undefined);

/** One channel of the Format (React: ChannelField): an inline Input field with the channel letter inside. Edits apply on Enter or blur. */
const ColorPickerChannel = defineComponent({
  name: "ColorPickerChannel",
  props: {
    letter: { type: String, required: true },
    name: { type: String, required: true },
    value: { type: String, required: true },
    onCommit: { type: Function as PropType<(text: string) => void>, required: true },
  },
  setup(props) {
    const draft = ref<string | null>(null);
    const commit = () => {
      if (draft.value === null) return;
      props.onCommit(draft.value);
      draft.value = null;
    };
    return () => h(InputField, {
      layout: "inline",
      size: "sm",
      "aria-label": props.name,
      value: draft.value ?? props.value,
      spellcheck: false,
      autocomplete: "off",
      onValueChange: (text: string) => { draft.value = text; },
      onBlur: commit,
      onKeydown: (event: KeyboardEvent) => {
        if (event.key === "Enter") { event.preventDefault(); commit(); }
        // Escape drops an edit first; with nothing to drop it goes on and closes the picker.
        else if (event.key === "Escape" && draft.value !== null) { event.preventDefault(); event.stopPropagation(); draft.value = null; }
      },
    }, { label: () => h("span", { "aria-hidden": "true" }, props.letter) });
  },
});

/**
 * Figma Color-Picker (15708:5927), React: components/ColorPicker. The Saturation area (a 2D slider: ← → saturation,
 * ↑ ↓ brightness, Shift for 10 steps), the hue on a Slider, a Format select (Hex · RGB · HSL · HSB) with its channels as
 * inline Input fields (an edit applies on Enter or blur) and the saved colours as a ColorSelector.
 * `value` (v-model:value, `"#RRGGBB"`) or `default-value`; `format` (v-model:format) or `default-format`.
 * Inline it is a panel in its container (`role="group"`). As a popover (as DatePicker): `open`, `on-close` /
 * `on-open-change` (or `v-model:open`) for light dismiss and Escape, which returns focus to the anchor's control, and
 * `anchor-ref` (a template ref, a getter or the element) to sit under a field. `aria-label`, `aria-labelledby`, `class`
 * and `data-*` reach the root, as React's.
 */
export const ColorPicker = defineComponent({
  name: "ColorPicker",
  inheritAttrs: false,
  props: {
    /** The colour as a hex value (`"#1F6FEB"`; 3-digit and lowercase are read too), controlled. */
    value: { type: String, default: undefined },
    /** The first colour when uncontrolled. */
    defaultValue: { type: String, default: "#000000" },
    /** Which channels the value fields show (Figma `Format`), controlled. */
    format: { type: String as PropType<ColorFormat>, default: undefined },
    /** The first Format when uncontrolled. */
    defaultFormat: { type: String as PropType<ColorFormat>, default: "hex" },
    /** Saved colours under the fields (Figma `Saved`), as hex values; picking one sets the value. Empty: no row. */
    savedColors: { type: Array as PropType<string[]>, default: () => [] },
    /** Default true. As a popover, pass `open` with a close handler. */
    open: { type: Boolean, default: true },
    /** Called with `false` on an outside pointer-down and Escape (`update:open` too). */
    onOpenChange: handler<(open: boolean) => void>(),
    /** Popover behaviour: called on an outside pointer-down and Escape. */
    onClose: handler<() => void>(),
    /** The field it sits under (a template ref, a getter or the element): its input box places the popover, a pointer-down
     *  on it is left to the field, Escape returns focus to its control. Passing it makes the picker a popover. */
    anchorRef: { type: null as unknown as PropType<ElementSource>, default: undefined },
  },
  emits: {
    valueChange: (_value: string) => true,
    "update:value": (_value: string) => true,
    formatChange: (_format: ColorFormat) => true,
    "update:format": (_format: ColorFormat) => true,
    "update:open": (_open: boolean) => true,
  },
  setup(props, { attrs, emit }) {
    const t = useZenLabels();
    const instance = getCurrentInstance();
    const root = shallowRef<HTMLDivElement | null>(null);
    const areaEl = shallowRef<HTMLDivElement | null>(null);
    const anchor = () => resolveElement(props.anchorRef);
    const hex = useControllableState<string>(() => colorPickerValue(props.value), colorPickerDefaultValue(props.defaultValue), (next) => {
      emit("valueChange", next);
      emit("update:value", next);
    });
    // HSB is the picker's own state: it keeps the hue of a grey and the saturation of black while you drag. Only a value
    // set from outside resyncs it.
    const hsb = shallowRef<Hsb>(colorPickerInitialHsb(hex.current.value));
    watch(() => hex.current.value, (value) => {
      if (hsbToHex(hsb.value) === value) return;
      const next = hexToHsb(value);
      if (next) hsb.value = colorPickerKeepHue(next, hsb.value);
    });
    const commit = (next: Hsb) => {
      hsb.value = next;
      hex.set(hsbToHex(next));
    };
    const format = useControllableState<ColorFormat>(() => props.format, props.defaultFormat, (next) => {
      emit("formatChange", next);
      emit("update:format", next);
    });

    // Popover behaviour, as DatePicker: anchored under the field, one popover at a time, light dismiss, Escape.
    const closable = () => Boolean(props.onClose || props.onOpenChange || instance?.vnode.props?.["onUpdate:open"]);
    const inline = () => !closable() && props.anchorRef === undefined;
    /** Every close request: `close`, `openChange(false)` and `update:open`. */
    const requestClose = () => { props.onClose?.(); props.onOpenChange?.(false); emit("update:open", false); };
    const placement = useAnchoredPosition(root, () => props.open, () => ({ anchor: () => colorPickerAnchorBox(anchor()) }));
    useExclusivePopover(() => props.open, computed(() => (closable() ? requestClose : undefined)), root, anchor);
    let detach: (() => void) | undefined;
    onMounted(() => {
      watch([() => props.open, closable], ([open, canClose]) => {
        detach?.();
        detach = undefined;
        if (!open || !canClose) return;
        const handlePointerDown = (event: PointerEvent) => {
          if (colorPickerIsOutside(event.target as Node | null, root.value, anchor())) requestClose();
        };
        document.addEventListener("pointerdown", handlePointerDown);
        detach = () => document.removeEventListener("pointerdown", handlePointerDown);
      }, { immediate: true, flush: "post" });
    });
    onBeforeUnmount(() => detach?.());

    // The Saturation area: a 2D slider.
    let dragging = false;
    const moveTo = (event: PointerEvent) => {
      const box = areaEl.value?.getBoundingClientRect();
      if (!box) return;
      commit(colorPickerAreaPoint(hsb.value, box, event.clientX, event.clientY));
    };
    const onAreaPointerdown = (event: PointerEvent) => {
      const area = event.currentTarget as HTMLDivElement;
      dragging = true;
      area.setPointerCapture(event.pointerId);
      area.focus({ preventScroll: true });
      moveTo(event);
    };
    const onAreaKeydown = (event: KeyboardEvent) => {
      const next = colorPickerAreaKey(hsb.value, event.key, event.shiftKey);
      if (!next) return;
      event.preventDefault();
      commit(next);
    };
    const onKeydown = (event: KeyboardEvent) => {
      // Escape closes the popover (an inner Select list or a channel edit handles its own Escape first). The key is used
      // up here, so a Dialog or Side Panel around the field stays open.
      if (event.key !== "Escape" || event.defaultPrevented || !closable()) return;
      event.preventDefault();
      event.stopPropagation();
      // Focus goes back to the field that opened it (a click outside keeps the focus where it landed).
      const returnTo = colorPickerReturnTarget(root.value, anchor());
      requestClose();
      returnTo?.focus({ preventScroll: true });
    };

    return () => {
      if (!props.open) return null;
      const labels = t.value;
      const isInline = inline();
      const current = hsb.value;
      const value = hex.current.value;
      const shownFormat = format.current.value;
      const area = colorPickerArea(current, labels);
      const saved = colorPickerSaved(props.savedColors);
      return h("div", {
        ...dataAttrs(attrs),
        ref: root,
        class: ["zen-color-picker", attrs.class],
        ...colorPickerRoot({ inline: isInline, ariaLabel: attrs["aria-label"] as string | undefined, ariaLabelledBy: attrs["aria-labelledby"] as string | undefined, labels }),
        "data-side": isInline ? undefined : placement.value.side,
        style: isInline ? undefined : placementStyle(placement.value.style),
        onKeydown,
      }, [
        h("div", {
          ref: areaEl,
          class: "zen-color-picker__area",
          role: "slider",
          tabindex: 0,
          "aria-label": area.label,
          "aria-valuemin": 0,
          "aria-valuemax": 100,
          "aria-valuenow": area.valueNow,
          "aria-valuetext": area.valueText,
          style: area.hueStyle,
          onPointerdown: onAreaPointerdown,
          onPointermove: (event: PointerEvent) => { if (dragging) moveTo(event); },
          onPointerup: () => { dragging = false; },
          onPointercancel: () => { dragging = false; },
          onKeydown: onAreaKeydown,
        }, [h("span", { class: "zen-color-picker__handle", "aria-hidden": "true", style: area.handleStyle })]),
        h(Slider, {
          class: "zen-color-picker__hue",
          theme: "white",
          size: "md",
          icon: false,
          min: 0,
          max: 360,
          value: Math.round(current.h),
          onValueChange: (hue: number) => commit({ ...hsb.value, h: hue }),
          valueText: (hue: number) => `${hue}°`,
          "aria-label": labels.hue,
        }),
        h("div", { class: "zen-color-picker__value" }, [
          h(SelectField, {
            layout: "inline",
            size: "sm",
            label: labels.colourFormat,
            options: colorPickerFormatOptions,
            value: shownFormat,
            onValueChange: (next: string) => format.set(next as ColorFormat),
          }),
          h("div", { class: "zen-color-picker__channels" }, colorPickerChannels(current, shownFormat, labels).map(({ key, letter, name, value: channel }, index) => h(ColorPickerChannel, {
            key, letter, name, value: channel,
            onCommit: (text: string) => { const next = parseChannel(hsb.value, shownFormat, index, text); if (next) commit(next); },
          }))),
        ]),
        saved.length
          ? h("div", { class: "zen-color-picker__saved" }, [
            h("span", { class: colorPickerSavedLabelClass, "aria-hidden": "true" }, labels.savedColours),
            h(ColorSelector, {
              "aria-label": labels.savedColours,
              colors: colorPickerSavedOptions(saved),
              value: saved.includes(value) ? value : undefined,
              onValueChange: (color: string) => { const next = hexToHsb(color); if (next) commit(colorPickerKeepHue(next, hsb.value)); },
            }),
          ])
          : null,
      ]);
    };
  },
});
