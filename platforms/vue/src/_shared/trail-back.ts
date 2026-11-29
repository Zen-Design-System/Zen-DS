import { Comment, defineComponent, Fragment, h, isVNode, type PropType, type VNode, type VNodeChild } from "vue";
import "./core-icons";
import { useZenLabels } from "./context";
import { Breadcrumbs, type BreadcrumbItemData } from "../components/Breadcrumbs/Breadcrumbs";
import { Button } from "../components/Button/Button";
import { Icon } from "../components/Icon/Icon";

type NavigateListener = (item: BreadcrumbItemData, event: MouseEvent) => void;

/** The one vnode a slot's content is made of (comments aside, fragments opened), or undefined. */
function onlyVNode(nodes: VNodeChild): VNode | undefined {
  const found: VNode[] = [];
  const walk = (node: VNodeChild) => {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!isVNode(node) || node.type === Comment) return;
    if (node.type === Fragment) { walk(node.children as VNodeChild); return; }
    found.push(node);
  };
  walk(nodes);
  return found.length === 1 ? found[0] : undefined;
}

/** PageHeader's Back look (Button/Flat Primary Small with the medium chevron), naming the page it returns to. */
const TrailBack = defineComponent({
  name: "TrailBack",
  props: {
    parent: { type: Object as PropType<BreadcrumbItemData>, required: true },
    navigate: { type: [Function, Array] as PropType<NavigateListener | NavigateListener[]> },
  },
  setup(props) {
    const labels = useZenLabels();
    const go = (event: MouseEvent) => {
      const listeners = ([] as NavigateListener[]).concat(props.navigate ?? []);
      if (listeners.length) listeners.forEach((listener) => listener(props.parent, event));
      else if (props.parent.href) window.location.assign(props.parent.href);
    };
    return () => {
      const { label } = props.parent;
      return h(Button, {
        appearance: "flat", level: "primary", size: "sm",
        "aria-label": typeof label === "string" ? `${labels.value.back}: ${label}` : undefined,
        onClick: go,
      }, { startIcon: () => h(Icon, { name: "icon-chevron-left-line-medium", decorative: true }), default: () => [label] });
    };
  },
});

/**
 * A trail on a phone (React: _shared/trail-back.tsx phoneTrail; component-usage-rules §17): a Breadcrumbs gives way to a
 * Back to its parent crumb on a child page and to nothing on a root (one crumb). `nodes` is what the caller would draw
 * (a slot's content); anything that is not a lone Breadcrumbs with `items` comes back as it is. Back emits the
 * Breadcrumbs' `navigate` with the parent crumb, else follows its `href`.
 */
export function phoneTrail(nodes: VNodeChild): VNodeChild {
  const node = onlyVNode(nodes);
  if (!node || node.type !== Breadcrumbs) return nodes;
  const items = (node.props?.items as BreadcrumbItemData[] | undefined) ?? [];
  const parent = items.length >= 2 ? items[items.length - 2] : null;
  return parent ? h(TrailBack, { parent, navigate: node.props?.onNavigate as NavigateListener | NavigateListener[] | undefined }) : null;
}
