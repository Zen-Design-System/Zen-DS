import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type Ref } from "react";
import { useControllableState } from "../_shared/use-controllable-state";
import { SLIDER_FIELD_SCRUB_DISTANCE, sliderFieldKey, sliderFieldParse, sliderFieldPointerValue, sliderFieldScale, sliderFieldSize, sliderFieldState, sliderFieldTextClass, type SliderFieldSize, type SliderFieldSizeKey, type SliderFieldTheme } from "./model";
import "./slider-field.css";
import { dataAttributes } from "../_shared/data-attributes";

export { sliderFieldSizes, sliderFieldThemes, type SliderFieldSize, type SliderFieldTheme } from "./model";

export interface SliderFieldProps {
  /** What the number is (Figma `Label`), inside the field on the left: "Offset X", "Duration". */
  label: ReactNode;
  /** The number. Controlled with onValueChange. */
  value?: number;
  /** The first number when uncontrolled. Default: min. */
  defaultValue?: number;
  /** Called with the new number while scrubbing, on each arrow key and when a typed number is applied. */
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  /** The step of arrows and scrubbing; typed numbers round to it too. Default 1. */
  step?: number;
  /** The text of the number (Figma `Value`), e.g. `(v) => \`${v} px\``. Default: the number with the step's decimals. */
  formatValue?: (value: number) => string;
  /** The fill's colour: neutral (default) or accent. */
  theme?: SliderFieldTheme;
  /** Input sizes: md 40 (default), sm 32. Short or Figma spelling. */
  size?: SliderFieldSize;
  disabled?: boolean;
  /** Name for assistive technology when `label` is not plain text. */
  "aria-label"?: string;
  className?: string;
  /** The field's root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/**
 * Figma Slider/Field (15662:108207): a number that is also a slider. The whole field is the track: the Fill shows the
 * value inside min–max, the label sits left and the number right. Drag anywhere to scrub (State=Dragging), click
 * without dragging to type an exact number (State=Typing, the fill hides; Enter or leaving applies, Escape drops it),
 * arrow keys step (Shift: ten steps, Home / End: the limits). Input tokens: Input/Size Medium 40 · Small 32,
 * Input/Spacing paddings and gap, Corner-Radius/Input, Input/Background and Input/Border per state, Effect/Input; the
 * fill is Background/Neutral/Subtle/Hover (Dragging: Pressed), Accent: Background/Accent/Subtle/Hover (Pressed); the
 * label Body/Base/Medium in Content/Neutral/Light, the number in Content/Neutral/Strongest. For a value tuned by feel
 * without a number use Slider; for an exact quantity with steppers, NumberField.
 */
export function SliderField({
  label,
  value,
  defaultValue,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  formatValue,
  theme = "neutral",
  size: sizeProp = "md",
  disabled = false,
  "aria-label": ariaLabel,
  className,
  ref, ...rest
}: SliderFieldProps) {
  const size: SliderFieldSizeKey = sliderFieldSize(sizeProp);
  const id = useId().replace(/:/g, "");
  const { snap, clamp, format, ratio: ratioOf } = sliderFieldScale({ min, max, step, formatValue });
  const [current, setCurrent] = useControllableState<number>({
    value: value === undefined ? undefined : clamp(value),
    defaultValue: () => snap(defaultValue ?? min),
    onChange: onValueChange,
    name: "SliderField value",
  });
  const set = (next: number) => setCurrent(snap(next));
  const ratio = ratioOf(current);

  const sliderRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const press = useRef<{ x: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const typing = draft !== null;

  // The fill spans the whole field (label included), so the pointer is read against the field's box.
  const fromPointer = (event: ReactPointerEvent<HTMLElement>) => {
    const box = (event.currentTarget.closest(".zen-slider-field") ?? event.currentTarget).getBoundingClientRect();
    set(sliderFieldPointerValue(event.clientX, box, min, max));
  };
  const startTyping = () => {
    setDraft(format(current));
    requestAnimationFrame(() => { inputRef.current?.focus(); inputRef.current?.select(); });
  };
  // Enter and Escape hand focus back to the slider (the field they were typed in goes away); a blur leaves it where the
  // person moved it (a click on another field, Tab).
  const finishTyping = (apply: boolean, refocus = true) => {
    if (draft === null) return;
    const number = sliderFieldParse(draft);
    if (apply && number !== null) set(number);
    setDraft(null);
    if (refocus) requestAnimationFrame(() => sliderRef.current?.focus({ preventScroll: true }));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const action = sliderFieldKey(event.key, event.shiftKey, { current, min, max, step });
    if (!action) return;
    event.preventDefault();
    if ("value" in action) set(action.value);
    else startTyping();
  };
  const name = ariaLabel ?? (typeof label === "string" ? label : undefined);
  const state = sliderFieldState({ disabled, typing, dragging });

  return (
    <div {...dataAttributes(rest)}
      ref={ref}
      className={["zen-slider-field", className].filter(Boolean).join(" ")}
      data-size={size}
      data-tone={theme}
      data-state={state}
      style={{ "--zen-slider-field-ratio": ratio } as CSSProperties}
    >
      <span className="zen-slider-field__fill" aria-hidden="true" />
      <span className={`zen-slider-field__label ${sliderFieldTextClass}`} id={`${id}-label`}>{label}</span>
      {typing ? (
        <input
          ref={inputRef}
          className={`zen-slider-field__input ${sliderFieldTextClass}`}
          type="text"
          inputMode="decimal"
          aria-label={name}
          aria-labelledby={name ? undefined : `${id}-label`}
          value={draft}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => finishTyping(true, false)}
          onKeyDown={(event) => {
            if (event.key === "Enter") { event.preventDefault(); finishTyping(true); }
            else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); finishTyping(false); }
          }}
        />
      ) : (
        <div
          ref={sliderRef}
          className="zen-slider-field__control"
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabel ? undefined : `${id}-label`}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={current}
          aria-valuetext={format(current)}
          aria-disabled={disabled || undefined}
          onKeyDown={onKeyDown}
          onPointerDown={(event) => {
            if (disabled || event.button !== 0) return;
            press.current = { x: event.clientX, moved: false };
            // Capture keeps the scrub going outside the field; a pointer that cannot be captured still scrubs inside it.
            try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* not capturable */ }
          }}
          onPointerMove={(event) => {
            const pressed = press.current;
            if (!pressed) return;
            // A press turns into a scrub once it moves 3px: from then on the fill follows the pointer.
            if (!pressed.moved && Math.abs(event.clientX - pressed.x) < SLIDER_FIELD_SCRUB_DISTANCE) return;
            if (!pressed.moved) { pressed.moved = true; setDragging(true); }
            fromPointer(event);
          }}
          onPointerUp={() => {
            const pressed = press.current;
            press.current = null;
            setDragging(false);
            // A click without a drag types an exact number.
            if (pressed && !pressed.moved) startTyping();
          }}
          onPointerCancel={() => { press.current = null; setDragging(false); }}
        >
          <span className={`zen-slider-field__value ${sliderFieldTextClass}`}>{format(current)}</span>
        </div>
      )}
    </div>
  );
}
