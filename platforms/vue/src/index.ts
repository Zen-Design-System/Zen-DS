/*
 * @zen-ds/vue — the Zen Design System for Vue 3 (Code view P3, plan docs/research/code-languages-plan-2026-10-03.md §3.C).
 * Native Vue components that render the same markup, classes and data-* attributes as @zen-ds/react, so the same
 * styles.css draws them; tools/code-languages/vue-parity.mjs proves it component by component. README.md says how the
 * React API maps to Vue (slots, emits, attributes).
 */
export * from "./components/Badge/Badge";
export * from "./components/Button/Button";
export * from "./components/Divider/Divider";
export * from "./components/Icon/Icon";
export * from "./components/Link/Link";
export * from "./components/Motion/usePresence";
export * from "./components/Portal/Portal";
export * from "./components/VisuallyHidden/VisuallyHidden";
export * from "./components/Stepper/Stepper";
export * from "./components/DockIcon/DockIcon";
export * from "./components/FileIcon/FileIcon";
export * from "./components/ColorSelector/ColorSelector";
export * from "./components/AlertBanner/AlertBanner";
export * from "./components/InlineMessage/InlineMessage";
export * from "./components/EmptyState/EmptyState";
export * from "./components/Avatar/Avatar";
export * from "./components/Progress/Progress";
export * from "./components/Skeleton/Skeleton";
export * from "./components/Layout/Layout";
export * from "./components/Text/Text";
export * from "./components/MetricWidget/MetricWidget";
export * from "./components/ListItem/ListItem";
export * from "./components/PageHeader/PageHeader";
export * from "./components/Provider/Provider";
export * from "./components/AiChat/AiChat";
export * from "./components/Toggle/Toggle";
export * from "./components/Checkbox/Checkbox";
export * from "./components/RadioButton/RadioButton";
export * from "./components/Slider/Slider";
export * from "./components/Rating/Rating";
export * from "./components/Tag/Tag";
export * from "./components/Image/Image";
export * from "./components/Uploader/Uploader";
export * from "./components/Flag/Flag";
export * from "./components/Tabs/Tabs";
export * from "./components/Segmented/Segmented";
export * from "./components/Breadcrumbs/Breadcrumbs";
export * from "./components/Card/Card";
export * from "./components/Accordion/Accordion";
export * from "./components/DescriptionList/DescriptionList";
export * from "./components/TopNavigation/TopNavigation";
export * from "./components/BottomNavigation/BottomNavigation";
export * from "./components/ActionBar/ActionBar";
export * from "./components/Tooltip/Tooltip";
export * from "./components/Toast/Toast";
export * from "./components/Dialog/Dialog";
// SheetActionRow stays internal, as in React (Menu draws it on a phone): import it from the BottomSheet folder.
export { BottomSheet, type BottomSheetItem, type BottomSheetSize, type BottomSheetType } from "./components/BottomSheet/BottomSheet";
export * from "./components/SidePanel/SidePanel";
// Popover with its composables (useAnchoredPosition, useExclusivePopover, as React's hooks), Menu.
export * from "./components/Popover/Popover";
export * from "./components/Menu/Menu";
// Input (one React file, several here) and Search, an InputField with a search icon and a clear button.
export * from "./components/Input/Input";
export * from "./components/Search/Search";
// The chart family (one file per React file; Chart.ts re-exports them with the palette, ring sizes and data types).
export * from "./components/Chart/Chart";
// The Sidebar family, and the AppShell with its header parts and panes (AppShell.ts re-exports them with useAppShell).
export * from "./components/Sidebar/Sidebar";
export * from "./components/AppShell/AppShell";
// The Date Picker family (the calendar, its primitives, the Time-Picker) and the phone sheet; the Form family with the
// invalid-field helpers React's Form exports.
export * from "./components/DatePicker/DatePicker";
export * from "./components/DatePicker/DatePickerSheet";
export * from "./components/Form/Form";
// Chip (Normal, Advanced with its Popover or phone sheet, Number-only), ChipGroup, and Pagination, whose Inline page size
// is a Chip and Manually's an InputField.
export * from "./components/Chip/Chip";
export * from "./components/ChipGroup/ChipGroup";
export * from "./components/Pagination/Pagination";
// Chat (one React file per Vue file: Chat, ChatReply, ChatReactors, ChatEmojiPicker; Chat.ts re-exports the rest).
export * from "./components/Chat/Chat";
// Table with its cell primitives (TableText, TableMedia, TableTrend, TableBadges, TableTags, TableActions) and
// tableEditorTypeFor; its editors and bulk-action bar stay internal, as in React.
export * from "./components/Table/Table";
// Wave 4, group 3: SheetTable with SheetCode, SheetKey and SheetKeys (its cells draw Table's TableText); VoiceRecorder and
// AiVoiceConversation, and the useVoiceLevels composable.
export * from "./components/SheetTable/SheetTable";
export * from "./components/Voice/Voice";
export * from "./components/Voice/useVoiceLevels";
// Wave 4, group 4: ColorSwatch (a colour value's chip), ColorPicker (inline or a popover under a field, with colorFormats)
// and CurvePreview.
export * from "./components/ColorSwatch/ColorSwatch";
export * from "./components/ColorPicker/ColorPicker";
export * from "./components/CurvePreview/CurvePreview";
// Wave 4, group 2: BadgeStatus (a progress-ring status badge); the PropertyField row with its value cells (PropertyText,
// PropertySelect, PropertyStatus, PropertyDate, PropertyPeople, PropertyTags), whose pickers are a Popover or the
// DatePicker.
export * from "./components/BadgeStatus/BadgeStatus";
export * from "./components/PropertyField/PropertyField";
// Wave 4, group 5: DashboardHeader (Type=Main is a PageHeader); Shape with its paints, geometry, image fill and gradient
// exports, as React's folder; SliderField.
export * from "./components/DashboardHeader/DashboardHeader";
export * from "./components/Shape/Shape";
export * from "./components/SliderField/SliderField";
// Wave 4, group 1: the Calendar primitives with useCalendarDevice and the folder's values and types (calendarColors,
// calendarViews, calendarTitle, shiftPeriod, toDate) in Calendar.ts, then one file per React view.
export * from "./components/Calendar/Calendar";
export * from "./components/Calendar/CalendarToolbar";
export * from "./components/Calendar/CalendarWeekStrip";
export * from "./components/Calendar/CalendarMonth";
export * from "./components/Calendar/CalendarTimeGrid";
export * from "./components/Calendar/CalendarAgenda";
// Wave 4, group 7: the Timeline primitives (Marker, Item, Milestone, Gantt-Bar, Gantt-Label; TimelineTone,
// TimelineMarkerData) and the views (Activity, Milestones, Gantt) with their data types.
export * from "./components/Timeline/Timeline";
export * from "./components/Timeline/TimelineViews";
// Wave 4, group 6: the Schedule primitives (Resource, Slot, Itinerary-Item, Hour-Label, Event-Card) with the folder's
// data types in Schedule.ts, then one file per React view (Resource-Grid, Itinerary, Slot-Picker, Day-Planner).
export * from "./components/Schedule/Schedule";
export * from "./components/Schedule/ScheduleResourceGrid";
export * from "./components/Schedule/ScheduleItinerary";
export * from "./components/Schedule/ScheduleSlotPicker";
export * from "./components/Schedule/ScheduleDayPlanner";
