import { h, type VNode, type VNodeChild } from "vue";
import { typographyStyles } from "@zen-ds/core";

/**
 * Figma Primitives/Notification-Dot (4116:21789), React: _shared/notification-dot.tsx. Style=Dot without `value`,
 * Style=Number with it (the count, already formatted: "99+"); Theme Default (Negative), Active (Positive) or Accent.
 * Internal and decorative: the component that shows it positions it and puts the count in its own accessible name.
 */
export function notificationDot({ class: className, tone = "default", value }: { class?: string; tone?: "default" | "active" | "accent"; value?: VNodeChild } = {}): VNode {
  const number = value !== undefined && value !== null && value !== false && value !== "";
  return h("span", {
    class: ["zen-notification-dot", className],
    "data-style": number ? "number" : undefined,
    "data-tone": tone === "default" ? undefined : tone,
    "aria-hidden": "true",
  }, [number ? h("span", { class: typographyStyles["Caption/Regular"] }, [value]) : null]);
}
