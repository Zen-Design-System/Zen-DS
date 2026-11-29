import { defineComponent, h, onBeforeUnmount, onMounted, onUpdated, shallowRef, type PropType, type VNode } from "vue";
import { tableBulkMenuItems, tableFittingActions, tableGroupActions, tableWatchBulkRoom, typographyStyles, type ButtonLevel, type ButtonSize, type IconName } from "@zen-ds/core";
import { useZenLabels } from "../../_shared/context";
import { IconButton } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { Menu, type MenuEntry } from "../Menu/Menu";
import { PopoverBulkAction, PopoverBulkActionDivider, PopoverBulkActionGroup } from "../Popover/Popover";
import type { TableBulkAction } from "./types";

/** An icon-only Button/Icon-Flat Medium Primary: an icon name as the prop, a VNode in the `icon` slot. */
export function flatIconButton(attrs: { level?: ButtonLevel; size?: ButtonSize; tooltip?: string | false; [attr: string]: unknown }, icon: IconName | VNode) {
  const props = { ...attrs, appearance: "flat" as const, level: attrs.level ?? ("primary" as const), size: attrs.size ?? ("md" as const) };
  return typeof icon === "string" ? h(IconButton, { ...props, icon }) : h(IconButton, props, { icon: () => icon });
}

/** The open More menu of a bar (teleported): the surface its trigger names with aria-controls. */
function inMoreMenu(bar: Element, node: Node) {
  return [...bar.querySelectorAll("[aria-controls]")].some((trigger) => document.getElementById(trigger.getAttribute("aria-controls") ?? "")?.contains(node));
}

/**
 * The bulk-action bar (React: TableBulkBar): Clear selection, the count, then the actions. Actions that don't fit the
 * dock's width move, from the end, into a More menu. It renders every action, measures (before paint) and keeps what
 * fits; a width change of the dock, or of the buttons (density), measures again.
 */
export const TableBulkBar = defineComponent({
  name: "TableBulkBar",
  props: {
    count: { type: Number, required: true },
    actions: { type: Array as PropType<TableBulkAction[]>, required: true },
    onClear: { type: Function as PropType<() => void>, required: true },
    onFocusInside: { type: Function as PropType<(inside: boolean) => void>, required: true },
  },
  setup(props) {
    const labels = useZenLabels();
    const dock = shallowRef<HTMLDivElement | null>(null);
    // The count's text width changes with the count, so a new count measures again too.
    const keyOf = () => `${props.actions.length}:${props.count}`;
    const fit = shallowRef<{ key: string; shown: number } | null>(null);
    const measure = () => {
      const bar = dock.value?.firstElementChild as HTMLElement | null | undefined;
      const key = keyOf();
      if ((fit.value !== null && fit.value.key === key) || !dock.value || !bar) return;
      fit.value = { key, shown: tableFittingActions(dock.value, bar) };
    };
    /*
     * Whether the focus is in the bar, as React's focus and blur on it see it: React's events also bubble out of the More
     * menu's portal, Vue's do not, so the document's focus events are read and the open menu counts as the bar.
     */
    const inTree = (node: EventTarget | null) => {
      const bar = dock.value?.firstElementChild;
      return Boolean(bar && node instanceof Node && (bar.contains(node) || inMoreMenu(bar, node)));
    };
    const onFocusIn = (event: FocusEvent) => { if (inTree(event.target)) props.onFocusInside(true); };
    const onFocusOut = (event: FocusEvent) => {
      const bar = dock.value?.firstElementChild;
      if (inTree(event.target) && !(bar && event.relatedTarget instanceof Node && bar.contains(event.relatedTarget))) props.onFocusInside(false);
    };
    let stop: (() => void) | undefined;
    onMounted(() => {
      measure();
      if (dock.value) stop = tableWatchBulkRoom(dock.value, () => { fit.value = null; });
      document.addEventListener("focusin", onFocusIn);
      document.addEventListener("focusout", onFocusOut);
    });
    onUpdated(measure);
    onBeforeUnmount(() => {
      stop?.();
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    });

    return () => {
      const t = labels.value;
      const measured = fit.value !== null && fit.value.key === keyOf();
      const shown = measured ? fit.value!.shown : props.actions.length;
      const visible = tableGroupActions(props.actions.slice(0, shown));
      const overflow = props.actions.slice(shown);
      return h("div", { ref: dock, class: "zen-table__bulk-dock" }, [
        h(PopoverBulkAction, {
          class: "zen-table__bulk",
          "aria-label": t.selectedRowActions(props.count),
          // Escape in the open More menu closes the menu only.
          onKeydown: (event: KeyboardEvent) => {
            if (event.key === "Escape" && (event.currentTarget as Element).contains(event.target as Node)) { event.preventDefault(); props.onClear(); }
          },
        }, () => [
          flatIconButton({ "data-bulk-clear": "", "aria-label": t.clearSelection, onClick: props.onClear }, h(Icon, { name: "icon-x-medium-line" })),
          h("span", { class: `zen-table__bulk-count ${typographyStyles["Body/Base/Medium"]}`, role: "status" }, t.rowsSelected(props.count)),
          h(PopoverBulkActionDivider, { "data-bulk-lead": "" }),
          ...visible.flatMap((group, index) => [
            index ? h(PopoverBulkActionDivider, { key: `${group.key}-divider` }) : null,
            h(PopoverBulkActionGroup, { key: group.key, "aria-label": group.label }, () => group.actions.map((action) => flatIconButton({
              key: action.id, "data-bulk-action": "", "aria-label": action.label, disabled: action.disabled, onClick: action.onClick,
            }, action.icon))),
          ]),
          overflow.length
            ? h(Menu, { align: "end", items: tableBulkMenuItems(overflow) as MenuEntry[] }, {
              trigger: () => flatIconButton({ "aria-label": t.moreActions }, h(Icon, { name: "icon-dots-horizontal-line" })),
            })
            : null,
        ]),
      ]);
    };
  },
});
