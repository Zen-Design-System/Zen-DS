# Session log 2026-12-16

## Studio: the chrome opens Dark by default (S)

User: "mặc định studio UI luôn là dark nha".
- store.ts: `chromeTheme` defaults to "dark". New `chromeThemePicked` (types.ts), set by `setStudioTheme` (Zen Studio
  menu, Quick actions). Only a picked mode is read back from the saved prefs: every browser saved "light" before,
  picked or not (as the 272 px Pages width in `savedPanels`).
- The frames' Mode (`preview.theme`) is untouched: Light.
- E2E: `studioContext` pins a picked Light for the rows (they were written for Light chrome); `chrome: null` leaves the
  default. New row S-15: a new browser opens Dark, a browser that saved Light without picking opens Dark, a picked
  Light stays after a reload.
