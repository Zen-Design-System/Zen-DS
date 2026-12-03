/**
 * The built-in icon tooltip follows its anchor while it is open (trackIconTooltip, 2026-12-03): Enter on a Sidebar's
 * focused collapse control moved that control ~180px and renamed it, and the tooltip stayed where it had opened.
 */
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
import { IconButton, ZenProvider } from "../../src/index";

/** A control that moves and takes a longer name when pressed, as the Sidebar's collapse control does. */
function MovingControl() {
  const [moved, setMoved] = useState(false);
  return (
    <div style={{ paddingTop: 80, paddingLeft: moved ? 24 : 240 }}>
      <IconButton icon="icon-dots-horizontal-line" aria-label={moved ? "Expand the sidebar" : "Collapse"} onClick={() => setMoved((was) => !was)} />
    </div>
  );
}

/** How far the tooltip's centre sits from its control's centre, in px. */
function offCentre() {
  const layer = document.querySelector<HTMLElement>(".zen-tooltip-layer");
  const control = document.querySelector<HTMLElement>("button[aria-label]");
  if (!layer || !control || layer.style.visibility === "hidden") return Number.POSITIVE_INFINITY;
  const a = layer.getBoundingClientRect(), b = control.getBoundingClientRect();
  return Math.abs(a.left + a.width / 2 - (b.left + b.width / 2));
}

describe("icon tooltip", () => {
  it("stays centred on its control when the control moves and is renamed while the tooltip is open", async () => {
    const screen = await render(<ZenProvider><MovingControl /></ZenProvider>);
    await userEvent.keyboard("{Tab}");
    await expect.poll(offCentre).toBeLessThan(1);
    await userEvent.keyboard("{Enter}");
    await expect.element(screen.getByRole("tooltip")).toHaveTextContent("Expand the sidebar");
    await expect.poll(offCentre).toBeLessThan(1);
  });
});
