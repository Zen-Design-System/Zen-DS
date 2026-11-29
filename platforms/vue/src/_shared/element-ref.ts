import { isRef, type ComponentPublicInstance, type Ref } from "vue";

/*
 * An element as the popover composables and props take it (React: a RefObject). Vue code has it in several shapes: a
 * template ref (to an element, or to a component whose root element is used), a getter, React's `{ current }`, or the
 * element itself (a template unwraps a ref passed as a prop: `:anchor-ref="trigger"` hands over the element or the
 * component instance).
 */
export type ElementSource =
  | Ref<Element | ComponentPublicInstance | null | undefined>
  | (() => Element | ComponentPublicInstance | null | undefined)
  | { current: Element | null | undefined }
  | Element
  | ComponentPublicInstance
  | null
  | undefined;

const isElement = (value: unknown): value is HTMLElement => typeof Element !== "undefined" && value instanceof Element;

/** The element a source points at now, or null (also on the server). */
export function resolveElement<T extends HTMLElement = HTMLElement>(source: ElementSource | unknown): T | null {
  let value: unknown = source;
  if (typeof value === "function") value = (value as () => unknown)();
  else if (isRef(value)) value = value.value;
  else if (value && typeof value === "object" && !isElement(value) && "current" in value) value = (value as { current: unknown }).current;
  if (value && typeof value === "object" && !isElement(value) && "$el" in value) value = rootElement(value as ComponentPublicInstance);
  return isElement(value) ? (value as T) : null;
}

/**
 * A component's root element. A component whose root is a fragment (IconButton: its button, then its tooltip) has the
 * fragment's empty text anchor as `$el`: its first element is used instead, as React's forwarded ref reaches the button.
 */
function rootElement(instance: ComponentPublicInstance): Element | null {
  const el = instance.$el as Node | null;
  if (!el || isElement(el)) return el as Element | null;
  const end = instance.$.subTree.anchor as Node | null;
  for (let node = el.nextSibling; node && node !== end; node = node.nextSibling) if (isElement(node)) return node;
  return null;
}
