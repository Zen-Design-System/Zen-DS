import { useCallback } from "react";
import { glassStyles, type GlassStyleName } from "../../styles/generated/glass-styles";
import { attachGlass, canRefract } from "./glass-filter";
import { useZen } from "./zen-context";

/*
 * Figma's GLASS effect on a React element (glass-filter.ts draws it):
 *
 *   const glass = useLiquidGlass("liquid-glass-normal", style === "liquid-glass");
 *   <form ref={glass} …>
 */

/**
 * A ref that gives an element Figma's GLASS effect `style` (while `enabled`). One ref can go on several elements (each
 * gets its own filter); without Chromium it does nothing and the element keeps its CSS frost.
 */
export function useLiquidGlass(style: GlassStyleName, enabled = true) {
  // A theme switch re-attaches the glass, so its light is read again under the new mode.
  const theme = useZen()?.theme;
  return useCallback((element: HTMLElement | null) => {
    if (!element || !enabled || !canRefract()) return undefined;
    return attachGlass(element, glassStyles[style]);
  }, [style, enabled, theme]);
}
