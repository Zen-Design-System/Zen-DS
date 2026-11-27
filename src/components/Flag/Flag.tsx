import { useEffect, useState, type Ref, type SVGAttributes } from "react";
import type { FlagName } from "./flagNames";
import "./flag.css";
import { flagModel, flagsLoaded, loadedFlag, loadFlags, type FlagSize } from "./model";

export { flagSizes, type FlagSize } from "./model";

export type FlagProps = Omit<SVGAttributes<SVGSVGElement>, "children" | "name"> & {
  /** Figma Flag `Name`: the country or region, spelled as in Figma (e.g. "Vietnam", "United Kingdom"). */
  name: FlagName;
  /** Figma Size: Small 16 · Medium 24 (default) · Large 32, on the Image-Size scale (Avatar XSmall = Medium). */
  size?: FlagSize;
  /** Accessible name for a flag that stands alone. Omit it when the country name sits next to the flag (decorative). */
  label?: string;
  /** Forwarded to the root `<svg>`. */
  ref?: Ref<SVGSVGElement>;
};

/**
 * Figma Flag (7063:63834, 🍑 Iconography): 260 round country and region flags, 24×24 in Figma. A flag identifies a
 * country next to its name (locale pickers, phone codes, addresses, holiday calendars); it is never the only label.
 * Until the flag data has loaded, the same circle shows in Neutral/Subtle.
 */
export function Flag({ name, size: sizeProp = "md", label, className, ref, ...svgProps }: FlagProps) {
  const [markup, setMarkup] = useState<string | null>(() => loadedFlag(name));
  useEffect(() => {
    if (flagsLoaded()) { setMarkup(loadedFlag(name)); return undefined; }
    let alive = true;
    loadFlags().then((data) => { if (alive) setMarkup(data[name] ?? null); });
    return () => { alive = false; };
  }, [name]);
  const flag = flagModel({ size: sizeProp, label, markup });
  return (
    <svg
      {...svgProps}
      ref={ref}
      className={["zen-flag", className].filter(Boolean).join(" ")}
      {...flag.attributes}
      // Trusted, generated markup (scripts/build-flags.mjs rejects scripts, handlers and foreign objects).
      dangerouslySetInnerHTML={{ __html: flag.html }}
    />
  );
}
