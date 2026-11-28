import { useEffect, type RefObject } from "react";
import { useStableCallback } from "../_shared/use-stable-callback";
import { claimExclusivePopover, type OpenPopover } from "./model";

/**
 * One popover at a time: opening a popover for one object closes any popover that is open for another object
 * (Popover, DatePicker and any custom popup that calls this hook). A popover opened from inside another one — its
 * trigger or its own surface sits within the open popover — is nested, so the parent stays open.
 * Only closable popovers take part: pass the close callback; always-open previews (no close) are ignored.
 * The registry is the core's claimExclusivePopover (model.ts), shared with the Vue port.
 */
export function useExclusivePopover(open: boolean, close: (() => void) | undefined, rootRef: RefObject<HTMLElement | null>, anchorRef?: RefObject<HTMLElement | null>) {
  const closeLatest = useStableCallback(close);
  const closable = Boolean(close);
  useEffect(() => {
    if (!open || !closable) return undefined;
    const self: OpenPopover = { close: () => { closeLatest(); }, root: () => rootRef.current };
    const mine = [anchorRef?.current, rootRef.current].filter((node): node is HTMLElement => Boolean(node));
    return claimExclusivePopover(self, mine);
  }, [open, closable, rootRef, anchorRef]);
}
