import { computed, h, onMounted, ref, watch, type ComputedRef, type VNode, type VNodeChild } from "vue";
import type { IconName } from "@zen-ds/core";
import { Avatar } from "../components/Avatar/Avatar";
import { useZen } from "./context";
import { resolveElement, type ElementSource } from "./element-ref";
import { iconPart } from "./icon";

/**
 * Whether a control's list opens as a Bottom Sheet instead of its popover (React: components/_shared/phone-sheet.tsx;
 * SelectField, DateField, Menu, Chip). Figma has no phone popover: on a phone the list is a sheet. The nearest
 * `data-breakpoint` above the control decides (ZenProvider's, or a phone frame that only sets the attribute), else
 * ZenProvider's breakpoint; it is read after mount and again whenever the list opens or closes.
 */
export function usePhoneSheet(control: ElementSource, open: () => boolean): ComputedRef<boolean> {
  const zen = useZen();
  const domBreakpoint = ref<string | null>(null);
  const read = () => {
    domBreakpoint.value = resolveElement(control)?.parentElement?.closest("[data-breakpoint]")?.getAttribute("data-breakpoint") ?? null;
  };
  onMounted(() => {
    read();
    watch([open, () => zen?.breakpoint], read, { flush: "post" });
  });
  return computed(() => (domBreakpoint.value ?? zen?.breakpoint) === "mobile");
}

/** What leads an option's row in a phone sheet: its icon, else its picture (a photo or an avatar, by its theme). */
export function sheetLeading(option: { leading?: IconName | VNode; photoSrc?: string; photoAlt?: string; theme?: string }): VNodeChild {
  if (option.leading) return typeof option.leading === "string" ? iconPart(undefined, option.leading) : option.leading;
  if (!option.photoSrc) return undefined;
  const avatar = option.theme === "avatar-small" || option.theme === "avatar-big";
  return h(Avatar, { size: option.theme === "avatar-big" || option.theme === "photo-big" ? "medium" : "small", shape: avatar ? "circle" : "square", theme: "photo", src: option.photoSrc, alt: option.photoAlt ?? "" });
}
