/**
 * Micro-interactions batch D (docs/context/micro-interactions-research-2026-12-08.md): one-shot value cues mark only a
 * change, never the first render. BadgeCounter's new number, the Rating star just picked and an IconButton's swapped
 * icon carry data-changed / data-picked, which their CSS animates. Real browser (Chromium, reduced motion).
 */
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
import { BadgeCounter, Button, IconButton, ProgressBar, Rating, ZenProvider } from "../../src/index";

describe("value cues mark a change, not the first render", () => {
  it("BadgeCounter: the new number is marked and remounted once the count changes", async () => {
    function Counter() {
      const [count, setCount] = useState(3);
      return <ZenProvider><BadgeCounter value={count} /><Button onClick={() => setCount((n) => n + 1)}>Add</Button></ZenProvider>;
    }
    const screen = await render(<Counter />);
    const number = () => screen.container.querySelector(".zen-badge--counter .zen-badge__text > span, .zen-badge--counter span[aria-label]")!;
    expect(number().getAttribute("data-changed")).toBeNull();
    const first = number();
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    await expect.poll(() => number().textContent).toBe("4");
    expect(number().getAttribute("data-changed")).toBe("true");
    expect(number()).not.toBe(first);
    expect(getComputedStyle(number()).animationName).toBe("zen-badge-count-in");
  });

  it("Rating: only the star just picked pops", async () => {
    const screen = await render(<ZenProvider><Rating aria-label="Rate the stay" defaultValue={2} /></ZenProvider>);
    const picked = () => [...screen.container.querySelectorAll(".zen-rating__star")].map((star) => star.getAttribute("data-picked") ?? "-").join("");
    expect(picked()).toBe("-----");
    await userEvent.click(screen.getByRole("radio", { name: /4/ }));
    await expect.poll(picked).toBe("---true-");
    const icon = screen.container.querySelector(".zen-rating__star[data-picked] > .zen-icon")!;
    expect(getComputedStyle(icon).animationName).toBe("zen-rating-pop");
  });

  it("IconButton: a swapped named icon fades in; the first icon does not", async () => {
    function Copy() {
      const [copied, setCopied] = useState(false);
      return <ZenProvider><IconButton aria-label="Copy account number" icon={copied ? "icon-check-line" : "icon-copy-line"} onClick={() => setCopied(true)} /></ZenProvider>;
    }
    const screen = await render(<Copy />);
    const slot = () => screen.container.querySelector(".zen-button--icon-only > .zen-button__icon")!;
    expect(slot().getAttribute("data-changed")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Copy account number" }));
    await expect.poll(() => slot().getAttribute("data-changed")).toBe("true");
    expect(getComputedStyle(slot()).animationName).toBe("zen-button-icon-in");
  });
});

describe("ProgressBar fill (batch E)", () => {
  it("scales to the value from the start edge, in LTR and RTL", async () => {
    const screen = await render(
      <ZenProvider>
        <div style={{ width: 300 }}><ProgressBar value={40} aria-label="Upload" /></div>
        <div dir="rtl" style={{ width: 300 }}><ProgressBar value={40} aria-label="Upload RTL" /></div>
      </ZenProvider>,
    );
    for (const bar of screen.container.querySelectorAll(".zen-progress-bar")) {
      const track = bar.querySelector(".zen-progress-bar__track")!.getBoundingClientRect();
      const fill = bar.querySelector(".zen-progress-bar__fill")!;
      const rect = fill.getBoundingClientRect();
      expect(rect.width).toBeCloseTo(track.width * 0.4, 0);
      const rtl = bar.closest("[dir=rtl]") !== null;
      expect(rtl ? rect.right : rect.left).toBeCloseTo(rtl ? track.right : track.left, 0);
      // Tests run with reduced motion, where the fill jumps; the scale is a transform, not a width.
      expect(getComputedStyle(fill).transform).toMatch(/^matrix\(0\.4, /);
    }
  });
});
