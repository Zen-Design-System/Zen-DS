import { useRef, type ChangeEvent, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { useControllableState } from "../_shared/use-controllable-state";
import { renderIcon } from "../_shared/icon";
import type { IconName } from "../Icon";
import { toggleActivationKey, toggleButtonModel, toggleModel, toggleName, type ToggleSize, type ToggleState, type ToggleTheme } from "./model";
import "./toggle.css";

export { toggleSizes, toggleStates, toggleThemes, type ToggleSize, type ToggleState, type ToggleTheme } from "./model";

export interface ToggleButtonProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "type"> {
  /** On (true) or off (false) — controlled. */
  checked?: boolean;
  /** Initial state when uncontrolled. */
  defaultChecked?: boolean;
  /** Called with the new state when the switch is flipped. */
  onCheckedChange?: (checked: boolean) => void;
  /** @deprecated Use checked. */
  selected?: boolean;
  /** @deprecated Use defaultChecked. */
  defaultSelected?: boolean;
  /** Short (sm, md…) or Figma (small, medium…) spelling. XLarge (`xl`) is the 48px switch with an icon in its dot. */
  size?: ToggleSize;
  /** XLarge only (Figma Icon + Icon-Src): an icon in the dot, an icon name (`"icon-moon-01-line"`) or a node. It takes
   *  Toggle/Dot/Content/Unselected (Light) while off and /Selected (Strongest) while on; smaller dots have no room for
   *  it and leave it out. */
  icon?: IconName | ReactNode;
  state?: ToggleState;
  /** @deprecated Use onCheckedChange (or read event.target.checked). */
  onSelectedChange?: (selected: boolean, event: ChangeEvent<HTMLInputElement>) => void;
  /** The element with role="switch" (the one that takes focus); the native checkbox inside only carries the form value. */
  ref?: Ref<HTMLSpanElement>;
}

/**
 * Figma Toggle-Button (1523:104, page ❖ Toggle): the switch alone. A track two dots wide plus Spacing/Padding/3XSmall
 * around a dot of Toggle/Item/Size (Small 12 · Medium 16 · Large 20 · XLarge 44, with an icon in its dot); the track
 * takes Toggle/Bar/Background/Unselected|Seclected (Default, Hover, Disabled), the dot Toggle/Dot/Background. Select=Yes
 * slides the dot to the end. Name it with `aria-label` or a visible label (`aria-labelledby`); Toggle adds that label.
 */
export function ToggleButton({ checked, defaultChecked, onCheckedChange, selected, defaultSelected, size: sizeProp = "md", icon, state = "default", disabled, className, onSelectedChange, onChange, "aria-labelledby": labelledBy, "aria-describedby": describedBy, ref, ...inputProps }: ToggleButtonProps) {
  // `checked` / `defaultChecked` are the canonical names; `selected` / `defaultSelected` still work (the new name wins).
  const [isSelected, setSelected] = useControllableState({ value: checked ?? selected, defaultValue: defaultChecked ?? defaultSelected ?? false, onChange: onCheckedChange, name: "ToggleButton checked" });
  const inputRef = useRef<HTMLInputElement>(null);
  const toggle = toggleButtonModel({ size: sizeProp, state, disabled, selected: isSelected });
  const isDisabled = toggle.disabled;
  return (
    <span
      ref={ref}
      className={["zen-toggle-button", className].filter(Boolean).join(" ")}
      {...toggle.attributes}
      role="switch"
      aria-checked={isSelected}
      aria-disabled={isDisabled || undefined}
      aria-label={inputProps["aria-label"]}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      tabIndex={toggle.tabIndex}
      onClick={(event) => {
        if (isDisabled) return;
        // A click on the input itself comes from a surrounding <label> (or the forwarding below): keep focus on the
        // switch, so Space / Enter go on working after a click on the label text.
        if (event.target === inputRef.current) {
          if (document.activeElement !== event.currentTarget) event.currentTarget.focus({ preventScroll: true });
          return;
        }
        // The visible track is a Figma primitive, not the hidden input.
        // Forward pointer activation to the real input and suppress the
        // surrounding Toggle label's second implicit activation.
        event.preventDefault();
        inputRef.current?.click();
      }}
      onKeyDown={(event) => {
        if (isDisabled || !toggleActivationKey(event.key)) return;
        event.preventDefault();
        inputRef.current?.click();
      }}
    >
      <span className="zen-toggle-button__track" aria-hidden="true">
        <span className="zen-toggle-button__dot">{toggle.showsIcon && icon ? renderIcon(icon) : null}</span>
      </span>
      {/* The native checkbox only carries name/value for forms and fires the change event; the span above is the
          switch that takes focus and is announced. `hidden` takes the checkbox out of focus and the accessibility
          tree (tabIndex -1 alone does not: the switch had nested interactive content). A hidden checkbox still
          submits with its form and still toggles on .click() and from a surrounding <label>. */}
      <input
        ref={inputRef}
        {...inputProps}
        type="checkbox"
        checked={isSelected}
        disabled={isDisabled}
        tabIndex={-1}
        aria-hidden="true"
        hidden
        onChange={(event) => {
          onChange?.(event);
          setSelected(event.target.checked);
          onSelectedChange?.(event.target.checked, event);
        }}
      />
    </span>
  );
}

export interface ToggleProps extends ToggleButtonProps {
  label: ReactNode;
  /** Toggle (1526:5703) Content Subtext: short help under the label (Caption/Regular 11/16, Content/Neutral/Light). */
  caption?: ReactNode;
  bold?: boolean;
  theme?: ToggleTheme;
}

/**
 * Figma Toggle (1526:5703, page ❖ Toggle): a ToggleButton beside its Content, a label (Body/Base/Regular, Bold with
 * `bold`, Content/Neutral/Strongest) and an optional caption (Caption/Regular, Content/Neutral/Light), Spacing/Gap/Medium
 * apart (Small: Gap/Small). Theme text-first puts the label before the switch, as in a settings row; toggle-first after.
 * It applies at once: no Save.
 */
export function Toggle({ label, caption, bold = false, theme = "text-first", size: sizeProp = "sm", state = "default", disabled, className, ...props }: ToggleProps) {
  const toggle = toggleModel({ size: sizeProp, state, disabled, bold });
  const control = <ToggleButton {...props} size={toggle.size} state={state} disabled={disabled} aria-label={toggleName(label, props["aria-label"])} />;
  const content = (
    <span className="zen-toggle__content">
      <span className={toggle.labelClass}>{label}</span>
      {caption ? <span className={toggle.captionClass}>{caption}</span> : null}
    </span>
  );
  return (
    <label className={["zen-toggle", className].filter(Boolean).join(" ")} {...toggle.attributes} data-tone={theme}>
      {theme === "text-first" ? content : control}
      {theme === "text-first" ? control : content}
    </label>
  );
}
