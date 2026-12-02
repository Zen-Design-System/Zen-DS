# Session log 2026-12-02

## DatePicker: the day grid takes the APG keys (S)

- Why: the user approved it on 12-02 (left over from the Vue W3 session on 11-29: the day grid had no arrow keys, and
  Tab walked through every day).
- Model (`src/components/DatePicker/model.ts`, shared with Vue):
  - `datePickerKeyTarget`: arrows a day or a week, Home / End to Monday / Sunday, Page Up / Down a month and with Shift a
    year (a shorter month takes its last day), held to minDate / maxDate; Alt, Ctrl and Meta are left to the browser.
  - `datePickerMonthShowing`: the shown months turn as little as it takes (one month in a dual calendar).
  - `datePickerTabbableDay`: the roving tab stop (the moved day, the selection, today, else the first day that can be
    picked).
  - `datePickerFocusDayAfterAction` now focuses that day.
- React `DatePicker.tsx` and Vue `DatePicker.ts`: each day button takes `tabindex` 0 / -1 and a keydown handler; focus
  follows after the render (React effect, Vue `nextTick`).
- Docs: the keyboard table and a11y line in `guidelines.source.mjs`; `npm run guidelines:build`.
- Tests:
  - New `tests/interaction/date-picker-keys.test.tsx`.
  - The Vue behaviour scenarios that used Tab to reach the next day now use the arrows. The DatePicker scenario runs
    →, ↓, End, →, Page Down, Shift+Page Up and ↑ four times across three months.
- SSR parity: DatePicker, DateField and DatePickerSheet 95/95.
