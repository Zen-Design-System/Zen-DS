import { defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, watch, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import { descriptionItemModel, descriptionListAttributes, descriptionListKey, descriptionListNarrow, descriptionListWatchesWidth, type DescriptionListLayout } from "@zen-ds/core";
import { dataAttrs, restAttrs } from "../../_shared/attrs";
import { slotContent } from "../../_shared/slots";
import { Text } from "../Text/Text";

export { descriptionListLayouts, type DescriptionListLayout } from "@zen-ds/core";

/** Text or a vnode: what a row's term, value and action hold. */
type DescriptionText = string | number | VNode;

/** One term → description pair of a DescriptionList (`items`). */
export interface DescriptionListItem {
  /** The row's key. Defaults to the term when it is a string, otherwise the index. */
  id?: string;
  /** The label (dt): Body/Small/Regular, Content/Neutral/Light. */
  term: DescriptionText;
  /** The value (dd): Body/Base/Medium, Content/Neutral/Strongest. */
  description: DescriptionText;
  /** An action for this row only, e.g. a Tertiary sm "Edit" Button. */
  action?: VNode;
  /** The row that closes a calculation (a receipt total). One per list. */
  emphasis?: boolean;
}

/**
 * One row of a DescriptionList (React: DescriptionItem): a dt + dd group, plus a dd for the `action` slot. `term` and
 * `description` take text or a slot of the same name. Only `class` and `data-*` reach the row.
 *
 *   <DescriptionItem term="Total" description="$321.90" emphasis />
 */
export const DescriptionItem = defineComponent({
  name: "DescriptionItem",
  inheritAttrs: false,
  props: {
    /** The label (dt); the `term` slot takes any content. */
    term: { type: [String, Number] },
    /** The value (dd); the `description` slot takes any content. */
    description: { type: [String, Number] },
    /** The total row: Body/Base/Bold with a High rule above it. One per list. */
    emphasis: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ term?: () => VNodeChild; description?: () => VNodeChild; action?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const action = slotContent(slots.action);
      const row = descriptionItemModel(props.emphasis, Boolean(action));
      const term = slotContent(slots.term) ?? props.term;
      const description = slotContent(slots.description) ?? props.description;
      return h("div", { ...dataAttrs(attrs), class: ["zen-description-list__item", attrs.class], ...row.attributes }, [
        h(Text, { as: "dt", class: "zen-description-list__term", textStyle: row.termStyle, tone: row.termTone }, () => [term]),
        h(Text, { as: "dd", class: "zen-description-list__description", textStyle: row.descriptionStyle }, () => [description]),
        action ? h("dd", { class: "zen-description-list__action" }, [action]) : null,
      ]);
    };
  },
});

/**
 * A semantic description list (React: DescriptionList): order summaries and receipts, profile details, specs. Rows from
 * `items`, then DescriptionItem children (both render, items first). Inline rows stack under `stack-below` px of the
 * list's own width. Every attribute goes to the `<dl>`.
 *
 *   <DescriptionList :items="[{ term: 'Subtotal', description: '$311.90' }, { term: 'Total', description: '$321.90', emphasis: true }]" />
 */
export const DescriptionList = defineComponent({
  name: "DescriptionList",
  inheritAttrs: false,
  props: {
    /** The rows, in reading order. */
    items: { type: Array as PropType<DescriptionListItem[]>, default: () => [] },
    /** inline (default): term and value on one line; stacked: term above value. */
    layout: { type: String as PropType<DescriptionListLayout>, default: "inline" },
    /** Pale rules between rows. */
    divider: { type: Boolean, default: false },
    /** Inline layout only: below this width (px) of the list itself the rows stack; 0 keeps them inline. */
    stackBelow: { type: Number, default: 280 },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = shallowRef<HTMLElement | null>(null);
    const narrow = ref(false);
    let observer: ResizeObserver | undefined;
    // Inline rows stack under `stackBelow` px of their own width (a card, sheet or table cell), not the viewport's.
    const observe = () => {
      observer?.disconnect();
      observer = undefined;
      const element = root.value;
      if (!element || !descriptionListWatchesWidth(props.layout, props.stackBelow) || typeof ResizeObserver === "undefined") { narrow.value = false; return; }
      const update = () => { narrow.value = descriptionListNarrow(element.clientWidth, props.stackBelow); };
      update();
      observer = new ResizeObserver(update);
      observer.observe(element);
    };
    onMounted(observe);
    watch(() => [props.layout, props.stackBelow], observe);
    onBeforeUnmount(() => observer?.disconnect());
    return () => h("dl", { ...restAttrs(attrs), ref: root, class: ["zen-description-list", attrs.class], style: attrs.style, ...descriptionListAttributes(props.layout, props.divider, narrow.value) }, [
      ...props.items.map((item, index) => h(DescriptionItem, { key: descriptionListKey(item, index), emphasis: item.emphasis }, {
        term: () => [item.term],
        description: () => [item.description],
        ...(item.action ? { action: () => [item.action] } : {}),
      })),
      slots.default?.(),
    ]);
  },
});
