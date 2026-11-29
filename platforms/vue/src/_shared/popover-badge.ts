import type { InjectionKey } from "vue";

/**
 * The Badge an item of Theme=Badge draws, per item id (React: the Popover's `Item[id]/Badge` overrides). Vue does not port
 * Zen Studio's `overrides`; the one Zen component that sets an item's Badge this way, Table's select editor (Subtle,
 * like the cell), provides it here. Internal: not exported from the package.
 */
export const popoverItemBadgeKey: InjectionKey<(itemId: string) => { background?: "solid" | "subtle" } | undefined> = Symbol("zen-popover-item-badge");
