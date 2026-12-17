import { useStudio } from "../store";

/**
 * Notes written on the canvas itself (a board's title and kicker, a section's surface): the Studio's own colour mode and
 * type scale, not the preview's. The canvas takes the chrome's light or dark, so a title in the page's own Mode would
 * read dark on the dark canvas (user, 2026-12-17: "Các chữ không đổi sang dark theme").
 */
export function useCanvasNoteModes() {
  const chromeTheme = useStudio((state) => state.chromeTheme);
  return { "data-theme": chromeTheme, "data-typography": "dashboard" } as const;
}
