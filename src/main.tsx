import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { PlatformApp } from "./platform/PlatformApp";
import { AuthGate } from "./platform/auth/AuthGate";
import { SeatGate } from "./platform/studio/collab/SeatGate";
// The docs platform shows every icon (gallery, examples): register the whole set so nothing waits for a lazy bucket.
import "./icons/all";
import "./styles/fonts.css";
import "./styles/reset.css";
import "./styles/tokens.css";
import "./styles/typography.css";
import "./styles/style-effects.css";
import "./styles/foundations.css";

const StudioApp = lazy(() => import("./platform/studio/StudioApp").then((module) => ({ default: module.StudioApp })));

/**
 * Zen Studio (the canvas tool, src/platform/studio) is the default UI. `?ui=classic` opens the classic docs, and so does
 * an automated browser (navigator.webdriver: the QA gate's Playwright audits the classic DOM); `?ui=studio` forces the
 * Studio there. A build with `VITE_ZEN_UI=classic` opens the docs by default (the GitHub Pages docs site,
 * .github/workflows/pages.yml).
 */
function pickUi(): "studio" | "classic" {
  const ui = new URLSearchParams(window.location.search).get("ui");
  if (ui === "studio" || ui === "classic") return ui;
  return navigator.webdriver || import.meta.env.VITE_ZEN_UI === "classic" ? "classic" : "studio";
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthGate>
      {/* The hosted Studio (studio.dizai.studio) opens for seat holders only (platform/studio/collab/SeatGate.tsx). */}
      {pickUi() === "studio" ? <SeatGate><Suspense fallback={null}><StudioApp /></Suspense></SeatGate> : <PlatformApp />}
    </AuthGate>
  </StrictMode>,
);
