/**
 * The built-in icon tooltip follows its anchor while it is open (trackIconTooltip, 2026-12-03): Enter on a Sidebar's
 * focused collapse control moved that control ~180px and renamed it, and the tooltip stayed where it had opened. The
 * loop that follows it reads the anchor once a frame and ends when the tooltip closes or unmounts (React and Vue).
 */
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
import { createApp, h } from "vue";
import { IconButton, ZenProvider } from "../../src/index";
import * as V from "../../platforms/vue/src/index";

/** A control that moves and takes a longer name when pressed, as the Sidebar's collapse control does. */
function MovingControl() {
  const [moved, setMoved] = useState(false);
  return (
    // Both places leave the tooltip room to centre (near the edge it is moved inside the viewport instead).
    <div style={{ paddingTop: 80, paddingLeft: moved ? 200 : 400 }}>
      <IconButton icon="icon-dots-horizontal-line" aria-label={moved ? "Expand the sidebar" : "Collapse"} onClick={() => setMoved((was) => !was)} />
    </div>
  );
}

const control = () => document.querySelector<HTMLElement>("button[aria-label]");
/** Room around a control for its tooltip to centre. */
const roomy = { paddingTop: "80px", paddingLeft: "200px" };

/** How far the tooltip's centre sits from its control's centre, in px. */
function offCentre() {
  const layer = document.querySelector<HTMLElement>(".zen-tooltip-layer");
  const button = control();
  if (!layer || !button || layer.style.visibility === "hidden") return Number.POSITIVE_INFINITY;
  const a = layer.getBoundingClientRect(), b = button.getBoundingClientRect();
  return Math.abs(a.left + a.width / 2 - (b.left + b.width / 2));
}

/** Counts the control's getBoundingClientRect reads: the follow loop makes one a frame while the tooltip shows. */
function countReads(element: HTMLElement) {
  let reads = 0;
  const own = element.getBoundingClientRect.bind(element);
  element.getBoundingClientRect = () => { reads += 1; return own(); };
  return () => reads;
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Opens the tooltip by keyboard, checks the loop runs, then closes it with `close` and checks the loop ended. */
async function expectLoopEnds(close: () => Promise<void> | void) {
  await userEvent.keyboard("{Tab}");
  await expect.poll(offCentre).toBeLessThan(1);
  const reads = countReads(control()!);
  await expect.poll(reads, { message: "the open tooltip reads its control every frame" }).toBeGreaterThan(3);
  await close();
  // Past the fade-out (TOOLTIP_EXIT_MS, 80ms): from then on nothing reads the control.
  await pause(200);
  const after = reads();
  await pause(200);
  expect(reads(), "reads after the tooltip closed").toBe(after);
}

function mountVue(child: () => ReturnType<typeof h>) {
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(V.ZenProvider, null, { default: child }) });
  app.mount(host);
  let mounted = true;
  return () => { if (mounted) { mounted = false; app.unmount(); host.remove(); } };
}

describe("icon tooltip", () => {
  it("stays centred on its control when the control moves and is renamed while the tooltip is open", async () => {
    // Inter loaded first: this case is the move, not the first measure taken while the font still loads (which the loop
    // also corrects, by a few px).
    await Promise.all([...document.fonts].map((face) => face.load()));
    const screen = await render(<ZenProvider><MovingControl /></ZenProvider>);
    await userEvent.keyboard("{Tab}");
    await expect.poll(offCentre).toBeLessThan(1);
    await userEvent.keyboard("{Enter}");
    await expect.element(screen.getByRole("tooltip")).toHaveTextContent("Expand the sidebar");
    await expect.poll(offCentre).toBeLessThan(1);
  });

  const renderReact = () => render(<ZenProvider><div style={roomy}><IconButton icon="icon-dots-horizontal-line" aria-label="More" /></div></ZenProvider>);
  const mountVueButton = () => mountVue(() => h("div", { style: roomy }, [h(V.IconButton, { icon: "icon-dots-horizontal-line", "aria-label": "More" })]));

  it("React: the follow loop ends when the tooltip closes (Escape)", async () => {
    await renderReact();
    await expectLoopEnds(() => userEvent.keyboard("{Escape}"));
  });

  it("React: the follow loop ends when the open tooltip unmounts", async () => {
    const screen = await renderReact();
    await expectLoopEnds(() => screen.unmount());
  });

  it("Vue: the follow loop ends when the tooltip closes (Escape)", async () => {
    const unmount = mountVueButton();
    try {
      await expectLoopEnds(() => userEvent.keyboard("{Escape}"));
    } finally {
      unmount();
    }
  });

  it("Vue: the follow loop ends when the open tooltip unmounts", async () => {
    const unmount = mountVueButton();
    try {
      await expectLoopEnds(unmount);
    } finally {
      unmount();
    }
  });
});
