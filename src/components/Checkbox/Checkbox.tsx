import { useEffect, useRef, type ChangeEvent, type ReactNode, type Ref } from "react";
import { useControllableState } from "../_shared/use-controllable-state";
import { useMergedRefs } from "../_shared/merge-refs";
import { Icon } from "../Icon";
import "./checkbox.css";
import "../Icon/core";
import { dataAttributes } from "../_shared/data-attributes";
import { checkboxCaptionClass, checkboxInputName, checkboxLabel, checkboxLabelClass, checkboxMarkIcon, checkboxMarkModel, checkboxModel, type CheckboxSide, type CheckboxState } from "./model";

export { checkboxStates, type CheckboxSide, type CheckboxState } from "./model";

export interface CheckboxProps {
  checked?: boolean;
  defaultChecked?: boolean;
  indeterminate?: boolean;
  /** Called with the new checked state. */
  onCheckedChange?: (checked: boolean) => void;
  /** @deprecated Use onCheckedChange (or read event.target.checked). */
  onChange?: (checked: boolean, event: ChangeEvent<HTMLInputElement>) => void;
  label?: ReactNode;
  /** Name for a mark-only checkbox (no visible label, e.g. inside a List-Item or Table row). When set without `label`,
   *  no text renders — the Figma placeholder "Content label" only fills an unnamed demo. */
  "aria-label"?: string;
  /** .Primitives/Checkbox/Content Subtext: short help under the label (Caption/Regular 11/16, Content/Neutral/Light). */
  caption?: ReactNode;
  /** .Primitives/Checkbox/Content Bold=Yes (Body/Base/Bold). */
  bold?: boolean;
  checkSide?: CheckboxSide;
  state?: CheckboxState;
  disabled?: boolean;
  name?: string;
  value?: string;
  className?: string;
  /** The native checkbox input (the element that takes focus), e.g. to focus it or read `validity`. */
  ref?: Ref<HTMLInputElement>;
}

export function Checkbox({ checked, defaultChecked = false, indeterminate = false, onCheckedChange, onChange, label: labelProp, "aria-label": ariaLabel, caption, bold = false, checkSide = "left", state = "default", disabled = false, name, value, className, ref, ...rest }: CheckboxProps) {
  // "Content label" stays English on purpose: Figma's demo placeholder, shown only when neither label nor aria-label is set.
  const label = checkboxLabel(labelProp, ariaLabel);
  const [isChecked, setChecked] = useControllableState({ value: checked, defaultValue: defaultChecked, onChange: onCheckedChange, name: "Checkbox checked" });
  const checkbox = checkboxModel({ checked: isChecked, indeterminate, state, disabled, side: checkSide });
  const isDisabled = checkbox.disabled;
  // Indeterminate ("some selected") shows the minus mark whatever `checked` is, and is exposed as aria-checked="mixed"
  // through the native property (it has no HTML attribute).
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (inputRef.current) inputRef.current.indeterminate = indeterminate; }, [indeterminate]);
  const mergedRef = useMergedRefs(inputRef, ref);
  return (
    <label {...dataAttributes(rest)} className={["zen-checkbox", className].filter(Boolean).join(" ")} {...checkbox.attributes}>
      {/* Figma Checkbox/Text (309:46871): Container row = Check-Wrapper (2px block padding) + Content (fill).
          Content is .Primitives/Checkbox/Content (309:46789): Label (Body/Base Regular|Bold) and, when on, the Subtext
          (Caption/Regular, Content/Neutral/Light) directly under it — gap 3XSmall, aligned with the label, not the mark. */}
      <span className="zen-checkbox__row">
        {checkSide === "left" ? <CheckboxMark checked={isChecked} indeterminate={indeterminate} /> : null}
        {label !== undefined || caption ? <span className="zen-checkbox__content">
          {label !== undefined ? <span className={checkboxLabelClass(bold)}>{label}</span> : null}
          {caption ? <span className={checkboxCaptionClass}>{caption}</span> : null}
        </span> : null}
        {checkSide === "right" ? <CheckboxMark checked={isChecked} indeterminate={indeterminate} /> : null}
      </span>
      <input
        ref={mergedRef}
        type="checkbox"
        name={name}
        value={value}
        checked={isChecked}
        disabled={isDisabled}
        onChange={(event) => { setChecked(event.target.checked); onChange?.(event.target.checked, event); }}
        aria-label={checkboxInputName(ariaLabel, label)}
      />
    </label>
  );
}

function CheckboxMark({ checked, indeterminate }: { checked: boolean; indeterminate: boolean }) {
  const icon = checkboxMarkIcon(checked, indeterminate);
  return <span className="zen-checkbox__mark" aria-hidden="true"><span className="zen-checkbox__box">{icon ? <Icon name={icon} size="xs" decorative /> : null}</span></span>;
}

export interface CheckboxMarkProps {
  checked?: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  className?: string;
  /** The root `<span>` element. */
  ref?: Ref<HTMLSpanElement>;
}

/** Figma Checkbox/Mark on its own (16px, State=Default): the visual control for rows that own the
 * interaction themselves, e.g. multi-select Popover items. Decorative — the row carries the state. */
export function CheckboxMarkIndicator({ checked = false, indeterminate = false, disabled = false, className, ref, ...rest }: CheckboxMarkProps) {
  const icon = checkboxMarkIcon(checked, indeterminate);
  return (
    <span {...dataAttributes(rest)} ref={ref} className={["zen-checkbox-mark", className].filter(Boolean).join(" ")} {...checkboxMarkModel({ checked, indeterminate, disabled })} aria-hidden="true">
      <span className="zen-checkbox__box">{icon ? <Icon name={icon} size="xs" decorative /> : null}</span>
    </span>
  );
}
