import { type ChangeEvent, type ReactNode, type Ref } from "react";
import { Icon } from "../Icon";
import "./radio-button.css";
import "../Icon/core";
import { dataAttributes } from "../_shared/data-attributes";
import { radioButtonCaptionClass, radioButtonInputName, radioButtonLabel, radioButtonLabelClass, radioButtonModel, radioMarkIcon, type RadioSide, type RadioState } from "./model";

export { radioStates, type RadioSide, type RadioState } from "./model";

export interface RadioButtonProps {
  checked?: boolean;
  defaultChecked?: boolean;
  /** Called with the new checked state. */
  onCheckedChange?: (checked: boolean) => void;
  /** @deprecated Use onCheckedChange (or read event.target.checked). */
  onChange?: (checked: boolean, event: ChangeEvent<HTMLInputElement>) => void;
  label?: ReactNode;
  /** Name for a mark-only radio (no visible label). When set without `label`, no placeholder text renders. */
  "aria-label"?: string;
  /** .Primitives/Radio-Button/Content Subtext: short help under the label (Caption/Regular 11/16, Content/Neutral/Light). */
  caption?: ReactNode;
  bold?: boolean;
  radioSide?: RadioSide;
  state?: RadioState;
  disabled?: boolean;
  name?: string;
  value?: string;
  className?: string;
  /** The native radio input (the element that takes focus), e.g. to focus it or read `validity`. */
  ref?: Ref<HTMLInputElement>;
}

export function RadioButton({ checked, defaultChecked = false, onCheckedChange, onChange, label: labelProp, "aria-label": ariaLabel, caption, bold = false, radioSide = "left", state = "default", disabled = false, name, value, className, ref, ...rest }: RadioButtonProps) {
  // "Content label" stays English on purpose: Figma's demo placeholder, shown only when neither label nor aria-label is set.
  const label = radioButtonLabel(labelProp, ariaLabel);
  // Uncontrolled radios stay native (defaultChecked) so a group sharing `name` keeps exactly one
  // selection when arrow keys or clicks move it; visuals follow `:checked` in CSS.
  const radio = radioButtonModel({ checked, defaultChecked, state, disabled, side: radioSide });
  const isDisabled = radio.disabled;
  return (
    <label {...dataAttributes(rest)} className={["zen-radio-button", className].filter(Boolean).join(" ")} {...radio.attributes}>
      {radioSide === "left" ? <RadioMark /> : null}
      {label !== undefined || caption ? <span className="zen-radio-button__content">
        {label !== undefined ? <span className={radioButtonLabelClass(bold)}>{label}</span> : null}
        {caption ? <span className={radioButtonCaptionClass}>{caption}</span> : null}
      </span> : null}
      {radioSide === "right" ? <RadioMark /> : null}
      <input ref={ref} type="radio" name={name} value={value} {...(checked === undefined ? { defaultChecked } : { checked })} disabled={isDisabled} onChange={(event) => { onCheckedChange?.(event.target.checked); onChange?.(event.target.checked, event); }} aria-label={radioButtonInputName(ariaLabel, label)} />
    </label>
  );
}

function RadioMark() {
  return <span className="zen-radio-button__mark" aria-hidden="true"><span className="zen-radio-button__ring"><Icon name={radioMarkIcon} size="2xs" decorative /></span></span>;
}
