/**
 * DatePicker day grid keys (WAI-ARIA APG date picker grid): one day of each month in the tab order (the selected day, else
 * today, else the month's first that can be picked); the arrow keys move a day or a week, Home / End to the week's ends, Page Up / Down a
 * month and Shift+Page Up / Down a year, turning the month when the day leaves it; the keys stop at minDate / maxDate.
 */
import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
import { DatePicker, ZenProvider } from "../../src/index";
import { datePickerKeyTarget, datePickerMonthShowing, datePickerTabbableDay } from "../../src/components/DatePicker/model";

const today = new Date(2026, 8, 30); // Wednesday 30 September 2026
const name = (date: Date) => new Intl.DateTimeFormat("en", { weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(date);
const tabbable = () => [...document.querySelectorAll<HTMLButtonElement>(".zen-date-picker__day[tabindex='0']")].map((day) => day.getAttribute("aria-label"));
const focused = () => document.activeElement?.getAttribute("aria-label");

describe("DatePicker day keys (model)", () => {
  const from = new Date(2026, 0, 31); // Saturday 31 January 2026
  const key = (event: string, shiftKey = false, min?: Date, max?: Date) => datePickerKeyTarget({ key: event, shiftKey }, from, min, max)?.toDateString();

  it("moves a day, a week, to the week's ends, a month and a year", () => {
    expect(key("ArrowLeft")).toBe(new Date(2026, 0, 30).toDateString());
    expect(key("ArrowRight")).toBe(new Date(2026, 1, 1).toDateString());
    expect(key("ArrowUp")).toBe(new Date(2026, 0, 24).toDateString());
    expect(key("ArrowDown")).toBe(new Date(2026, 1, 7).toDateString());
    expect(key("Home")).toBe(new Date(2026, 0, 26).toDateString()); // Monday
    expect(key("End")).toBe(new Date(2026, 1, 1).toDateString()); // Sunday
    // A shorter month takes its last day.
    expect(key("PageDown")).toBe(new Date(2026, 1, 28).toDateString());
    expect(key("PageUp")).toBe(new Date(2025, 11, 31).toDateString());
    expect(key("PageDown", true)).toBe(new Date(2027, 0, 31).toDateString());
    expect(key("PageUp", true)).toBe(new Date(2025, 0, 31).toDateString());
  });

  it("stops at minDate / maxDate and leaves other keys and shortcuts alone", () => {
    expect(key("ArrowDown", false, undefined, new Date(2026, 1, 3))).toBe(new Date(2026, 1, 3).toDateString());
    expect(key("PageUp", false, new Date(2026, 0, 20))).toBe(new Date(2026, 0, 20).toDateString());
    expect(key("Enter")).toBeUndefined();
    expect(datePickerKeyTarget({ key: "ArrowLeft", metaKey: true }, from)).toBeNull();
  });

  it("turns the shown months as little as it takes", () => {
    const september = new Date(2026, 8, 1);
    expect(datePickerMonthShowing(september, 2, new Date(2026, 9, 31))).toBe(september);
    expect(datePickerMonthShowing(september, 2, new Date(2026, 10, 1)).toDateString()).toBe(new Date(2026, 9, 1).toDateString());
    expect(datePickerMonthShowing(september, 2, new Date(2026, 7, 31)).toDateString()).toBe(new Date(2026, 7, 1).toDateString());
  });

  it("puts a month's moved day, else its selection, else today, else its first day that can be picked in the tab order", () => {
    const september = new Date(2026, 8, 1);
    expect(datePickerTabbableDay(september, [null, new Date(2026, 8, 15), today])).toBe(new Date(2026, 8, 15).getTime());
    expect(datePickerTabbableDay(september, [new Date(2026, 9, 2), null, today])).toBe(today.getTime());
    expect(datePickerTabbableDay(september, [null, null, today], new Date(2026, 9, 1))).toBeNull();
    expect(datePickerTabbableDay(new Date(2026, 9, 1), [null, null, today], new Date(2026, 9, 5))).toBe(new Date(2026, 9, 5).getTime());
  });
});

describe("DatePicker day keys", () => {
  it("keeps one day in the tab order and moves it with the keys, turning the month, and Enter picks it", async () => {
    const onMonthChange = vi.fn();
    const onValueChange = vi.fn();
    const screen = await render(<ZenProvider><DatePicker today={today} defaultValue={new Date(2026, 8, 15)} onMonthChange={onMonthChange} onValueChange={onValueChange} /></ZenProvider>);
    const day = (date: Date) => screen.getByRole("button", { name: name(date), exact: true });
    expect(tabbable()).toEqual([name(new Date(2026, 8, 15))]);
    await userEvent.click(day(new Date(2026, 8, 15)));
    onValueChange.mockClear();
    const press = async (keys: string, expected: Date) => {
      await userEvent.keyboard(keys);
      await expect.poll(focused).toBe(name(expected));
      expect(tabbable()).toEqual([name(expected)]);
    };
    await press("{ArrowRight}", new Date(2026, 8, 16));
    await press("{ArrowDown}", new Date(2026, 8, 23));
    await press("{Home}", new Date(2026, 8, 21));
    await press("{End}", new Date(2026, 8, 27));
    await press("{ArrowDown}", new Date(2026, 9, 4));
    expect(onMonthChange).toHaveBeenLastCalledWith(new Date(2026, 9, 1));
    await press("{PageUp}", new Date(2026, 8, 4));
    await press("{Shift>}{PageDown}{/Shift}", new Date(2027, 8, 4));
    expect(onMonthChange).toHaveBeenLastCalledWith(new Date(2027, 8, 1));
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenCalledWith(new Date(2027, 8, 4));
  });

  it("gives each month a tab stop, stops at minDate / maxDate, and a dual calendar turns one month at a time", async () => {
    const screen = await render(<ZenProvider><DatePicker calendar="dual" today={today} minDate={new Date(2026, 8, 28)} maxDate={new Date(2026, 10, 3)} /></ZenProvider>);
    expect(tabbable()).toEqual([name(today), name(new Date(2026, 9, 1))]);
    expect(screen.getByRole("grid", { name: "September 2026" }).element()).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: name(today), exact: true }));
    await userEvent.keyboard("{ArrowUp}");
    await expect.poll(focused).toBe(name(new Date(2026, 8, 28)));
    await userEvent.keyboard("{PageDown}");
    await expect.poll(focused).toBe(name(new Date(2026, 9, 28)));
    expect(tabbable()).toEqual([name(today), name(new Date(2026, 9, 28))]);
    // November is past the two months shown: the calendar turns one month, to October and November.
    await userEvent.keyboard("{PageDown}");
    await expect.poll(focused).toBe(name(new Date(2026, 10, 3)));
    expect(screen.getByRole("button", { name: name(new Date(2026, 9, 1)), exact: true }).element()).toBeTruthy();
    expect(document.querySelector(`[aria-label='${name(new Date(2026, 8, 30))}']`)).toBeNull();
  });
});
