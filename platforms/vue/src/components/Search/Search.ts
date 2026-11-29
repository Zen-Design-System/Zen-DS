import { defineComponent, h, onMounted, ref, shallowRef, watch, type ComponentPublicInstance, type PropType, type SlotsType, type VNodeChild } from "vue";
import { isSearchShortcut, searchClass, searchFilterName, searchKeyShortcuts, searchSizeKey, type IconName, type SearchShape, type SearchSize, type SearchState, type SearchTheme, type SearchVariant } from "@zen-ds/core";
import "../../_shared/core-icons";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { useSearchShape } from "../../_shared/search-shape";
import { slotContent } from "../../_shared/slots";
import { useIconTooltip } from "../../_shared/tooltip";
import { Icon } from "../Icon/Icon";
import { InputField } from "../Input/Input";
import { attrOf, callListener, passNode } from "../Input/field";
import { InputLeadingTrailing, type InputLeadingTrailingOption } from "../Input/InputParts";

export { searchShapes, searchSizes, searchStates, searchThemes, searchVariants, type SearchShape, type SearchSize, type SearchState, type SearchTheme, type SearchVariant } from "@zen-ds/core";

/**
 * Figma Search/Default and Search/Popover, React: Search. An InputField (`type="search"`) with the search icon, the
 * clear button once it holds text, an optional ⌘K `shortcut` and a filter affordance (`theme`). `value` (v-model:value)
 * or `default-value`; `@value-change` reports the text on every change and "" when cleared, `@clear` the clear button.
 * The filter emits `@filter-click`, and with `filter-options` picks a value (`@filter-change`). Attributes and listeners
 * go to the input, `class` to the field's root. `label`, `leading`, `trailing` and `filterLabel` take text (an icon name
 * for leading/trailing) or the slot of the same name.
 */
export const Search = defineComponent({
  name: "Search",
  inheritAttrs: false,
  props: {
    /** `popover` is Figma Search/Popover: always Small, Corner-Radius/Input/Medium, no focus ring; `size` is ignored. */
    variant: { type: String as PropType<SearchVariant>, default: "default" },
    /** Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<SearchSize>, default: "md" },
    /** Figma's `Shape`: `rounded` is a pill. Default `default`, but `rounded` inside a phone's control bar or sheet. */
    shape: { type: String as PropType<SearchShape> },
    /** Optional Input label above the field; when set it also names the input. */
    label: { type: [String, Number] as PropType<string | number> },
    theme: { type: String as PropType<SearchTheme>, default: "default" },
    state: { type: String as PropType<SearchState> },
    /** Figma's `Icon-Search` property. */
    iconSearch: { type: Boolean, default: true },
    /** Replaces the search icon: an icon name (sized to the field) or the `leading` slot. */
    leading: { type: String as PropType<IconName | string> },
    /** Replaces the whole trailing group (clear button, shortcut, filter): an icon name or the `trailing` slot. */
    trailing: { type: String as PropType<IconName | string> },
    /** Shows the Figma Inputted clear affordance when the field has a value. */
    clearable: { type: Boolean, default: true },
    /** What is searched ("Search members"); also the accessible name without `label`/`aria-label`. Default: the locale's "Search". */
    placeholder: { type: String },
    /** Label paired with the chevron in the Filter-Dropdown variant. Default: the locale's "All". */
    filterLabel: { type: [String, Number] as PropType<string | number> },
    /** The filter affordance is clickable by default; false makes it decorative. */
    filterInteractive: { type: Boolean, default: true },
    /** `aria-haspopup` of the filter affordance when `@filter-click` opens your own surface. */
    filterHasPopup: { type: [String, Boolean] as PropType<"dialog" | "menu" | "listbox" | "tree" | "grid" | boolean | "true" | "false">, default: undefined },
    /** `aria-expanded` of that filter affordance. */
    filterExpanded: { type: Boolean, default: undefined },
    /** Filter-Dropdown picker: options open the list and replace `filterLabel` with the selected label. */
    filterOptions: { type: Array as PropType<InputLeadingTrailingOption[]> },
    filterValue: { type: String },
    /** Accessible name / Popover heading for the filter affordance. Default: the locale's "Filter". */
    filterActionLabel: { type: String },
    /** Field-Only State=Disabled: the clear button and the shortcut hint are hidden and the filter is locked. */
    disabled: { type: Boolean, default: false },
    /** Keyboard shortcut key shown as `⌘K`; pressing ⌘/Ctrl + key focuses the field. Hidden while the field has a value. */
    shortcut: { type: String },
  },
  emits: {
    valueChange: (_value: string) => true,
    "update:value": (_value: string) => true,
    clear: () => true,
    filterClick: (_event: MouseEvent) => true,
    filterChange: (_value: string, _option: InputLeadingTrailingOption) => true,
  },
  slots: Object as SlotsType<{ label?: () => VNodeChild; leading?: () => VNodeChild; trailing?: () => VNodeChild; filterLabel?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    const contextShape = useSearchShape();
    const field = shallowRef<ComponentPublicInstance | null>(null);
    const input = () => (field.value?.$el as HTMLElement | undefined)?.querySelector<HTMLInputElement>(".zen-input__native") ?? null;
    const own = ref(String(attrOf(attrs, "defaultValue", "default-value") ?? ""));
    const controlled = () => attrs.value !== undefined;
    const current = () => (controlled() ? String(attrs.value ?? "") : own.value);
    onMounted(() => {
      watch([() => props.shortcut, () => props.disabled], ([shortcut, disabled], _was, onCleanup) => {
        if (!shortcut || disabled) return;
        const onKey = (event: KeyboardEvent) => {
          if (isSearchShortcut(event, shortcut)) {
            event.preventDefault();
            input()?.focus();
          }
        };
        document.addEventListener("keydown", onKey);
        onCleanup(() => document.removeEventListener("keydown", onKey));
      }, { immediate: true });
    });
    const hasValue = () => current().length > 0 || props.state === "inputted";
    const showClear = () => props.clearable && hasValue() && !props.disabled;
    const clearTip = useIconTooltip(() => (showClear() ? t.value.clearSearch : false));
    const onInput = (event: Event) => {
      const next = (event.target as HTMLInputElement).value;
      own.value = next;
      callListener(attrs.onInput, event);
      emit("valueChange", next);
      emit("update:value", next);
    };
    const clear = () => {
      // The clear button unmounts once the field is empty: keep focus in the field instead of letting it fall to <body>.
      // Focus moves first, so a @clear that sends focus elsewhere still wins.
      input()?.focus();
      own.value = "";
      emit("clear");
      if (controlled()) callListener(attrs.onInput, { target: { value: "" }, currentTarget: { value: "" } });
      emit("valueChange", "");
      emit("update:value", "");
    };
    return () => {
      const shape = props.shape ?? contextShape() ?? "default";
      const size = searchSizeKey(props.variant, props.size);
      const placeholder = props.placeholder ?? t.value.search;
      const label = slotContent(slots.label) ?? props.label;
      const filterLabel = slotContent(slots.filterLabel) ?? (props.filterLabel === undefined ? t.value.filterAll : props.filterLabel);
      const filterActionLabel = props.filterActionLabel ?? t.value.filter;
      const leading = iconPart(slots.leading, props.leading, { size: "sm" }) ?? (props.iconSearch ? h(Icon, { name: "icon-search-medium-line", size: "sm" }) : null);
      const clearContent = showClear()
        ? h("button", clearTip.bind({ class: "zen-search__clear", type: "button", "aria-label": t.value.clearSearch, onClick: clear }), [
          h(Icon, { name: "icon-x-circle-solid", size: size === "medium" ? "base" : "sm", decorative: true }),
          clearTip.tooltip(),
        ])
        : null;
      // Filter affordances reuse Input's Leading/Trailing primitive, so they click, hover and focus like Input slots.
      const onFilterClick = (event: MouseEvent) => emit("filterClick", event);
      let themeTrailing: VNodeChild = null;
      if (props.theme === "filter-icon") {
        themeTrailing = h(InputLeadingTrailing, {
          size, interactive: props.filterInteractive, onClick: onFilterClick,
          "aria-label": filterActionLabel, "aria-haspopup": props.filterHasPopup, "aria-expanded": props.filterExpanded,
        }, { icon: () => h(Icon, { name: "icon-settings-03-line", decorative: true }) });
      } else if (props.theme === "filter-dropdown") {
        const filterProps: Record<string, unknown> = {
          size, dropdown: true, interactive: props.filterInteractive, onClick: onFilterClick,
          options: props.filterOptions, value: props.filterValue, onValueChange: (value: string, option: InputLeadingTrailingOption) => emit("filterChange", value, option),
          popoverLabel: filterActionLabel, "aria-haspopup": props.filterHasPopup, "aria-expanded": props.filterExpanded,
          "aria-label": searchFilterName(filterActionLabel, filterLabel, Boolean(props.filterOptions?.length)),
        };
        const filterSlots: Record<string, () => VNodeChild> = {};
        passNode(filterProps, filterSlots, "label", filterLabel);
        themeTrailing = h(InputLeadingTrailing, filterProps, filterSlots);
      }
      const shortcutContent = props.shortcut && !hasValue() && !props.disabled
        ? h("span", { class: "zen-search__shortcut", "aria-hidden": "true" }, [h(Icon, { name: "icon-command-line", decorative: true }), h("span", null, props.shortcut.toUpperCase())])
        : null;
      const trailing = iconPart(slots.trailing, props.trailing, { size: "sm" })
        ?? (clearContent || themeTrailing || shortcutContent ? h("span", { class: "zen-search__trailing-group" }, [clearContent, shortcutContent, themeTrailing]) : null);
      const { onInput: _onInput, value: _value, defaultValue: _defaultValue, "default-value": _default, class: className, ...rest } = attrs;
      const fieldProps: Record<string, unknown> = {
        ...rest,
        ref: field,
        value: controlled() ? attrs.value : own.value,
        onInput,
        type: "search",
        disabled: props.disabled,
        "aria-keyshortcuts": searchKeyShortcuts(props.shortcut, props.disabled, attrs["aria-keyshortcuts"] as string | undefined),
        class: [searchClass(props.variant, shape), className],
        size,
        state: props.state,
        placeholder,
        "aria-label": attrs["aria-label"] ?? (label ? undefined : placeholder),
        "data-tone": props.theme,
      };
      const fieldSlots: Record<string, () => VNodeChild> = {};
      passNode(fieldProps, fieldSlots, "leading", leading);
      passNode(fieldProps, fieldSlots, "trailing", trailing);
      passNode(fieldProps, fieldSlots, "label", label);
      return h(InputField, fieldProps, fieldSlots);
    };
  },
});
