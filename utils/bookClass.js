import { addDays, addMinutes, endOfMonth, endOfWeek, format, isValid, parse, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { FALLBACK_TIMEZONE } from "@/utils/calendarEvents";

const SLOT_FORMAT = "yyyy-MM-dd HH:mm:ss";

/**
 * From / To of the Booked Classes filter, as legacy studentBookClassContent.js: Today, Yesterday,
 * Week (Sunday to Saturday), Month (1st to last day) in the browser's local date; Custom keeps the picked dates.
 */
export function bookedClassDateRange(dateType, startDate, endDate, now = new Date()) {
  if (dateType === "custom") return [startDate ?? null, endDate ?? null];
  if (dateType === "yesterday") {
    const yesterday = addDays(now, -1);
    return [yesterday, yesterday];
  }
  if (dateType === "week") return [startOfWeek(now, { weekStartsOn: 0 }), endOfWeek(now, { weekStartsOn: 0 })];
  if (dateType === "month") return [startOfMonth(now), endOfMonth(now)];
  return [now, now];
}

function parseSlot(value) {
  const date = parse(String(value || ""), SLOT_FORMAT, new Date());
  return isValid(date) ? date : null;
}

/**
 * Slot status for the weekly grid, mirroring legacy
 * studentBookClassContent.js weeklyBookClassTableBody: a slot is "closed"
 * when its day is already past (browser-local date, as legacy) or when it
 * starts within `showSlotAfter` hours of now in the student's timezone
 * (bookedStartDate is a wall-clock time in that zone).
 */
export function getSlotState(slot, day, { timeZoneName, showSlotAfter }) {
  const tz = timeZoneName || FALLBACK_TIMEZONE;
  const dayDate = new Date(day.displayStartDateWithoutDay);
  const pastDay = isValid(dayDate) && startOfDay(dayDate) < startOfDay(new Date());
  const start = parseSlot(slot.bookedStartDate);
  const nowInZone = toZonedTime(new Date(), tz);
  const cutoff = new Date(nowInZone.getTime() + (parseInt(showSlotAfter, 10) || 0) * 60 * 60 * 1000);
  const tooSoon = !start || start < cutoff;

  if (slot.status === "Booked") return pastDay || tooSoon ? "closed" : "booked";
  if (slot.status === "Available") return pastDay || tooSoon ? "closed" : "available";
  return "closed";
}

/**
 * This week's slots from get-teacher-time-to-show-weekly-calendar as one block. A week that crosses into a new month
 * comes back split per month (e.g. Nov 29–30, then Dec 1–5), so every block's days are joined; null when there's no week.
 */
export function currentWeek(slots) {
  const blocks = slots?.teacherWeeklyTimeCurrLiveClass?.teacherAssignTimeWeekList ?? [];
  if (blocks.length === 0) return null;
  return { ...blocks[0], teacherAllDataInOneList: blocks.flatMap((b) => b.teacherAllDataInOneList ?? []) };
}

/** Booking window end, same arithmetic as legacy calculateEndDateTime. */
export function getSlotEnd(bookedStartDate, durationMinutes) {
  const start = parseSlot(bookedStartDate);
  if (!start) return null;
  const end = addMinutes(start, Number(durationMinutes) || 0);
  return { endDateTime: format(end, SLOT_FORMAT), endTime: format(end, "h:mm a") };
}

/** "Mon Oct 26, 2026" -> { dateText: "Oct 26", dayName: "MON" } (legacy table head). */
export function getDayHeading(day) {
  const raw = String(day.displayStartDate || day.displayStartDateWithoutDay || "");
  const parts = raw.split(",")[0].split(" ");
  if (parts.length >= 3) return { dateText: `${parts[1]} ${parts[2]}`, dayName: parts[0].toUpperCase() };
  return { dateText: raw, dayName: "" };
}

export const BOOKED_CLASS_STATUS_STYLES = {
  "Reschedule Session": { label: "Rescheduled", className: "bg-orange-500 text-white" },
  "Missed by Student": { label: "Missed by Student", className: "bg-black text-white" },
  "Missed by Teacher": { label: "Missed by Teacher", className: "bg-pink-600 text-white" },
  Completed: { label: "Completed", className: "bg-violet-600 text-white" },
  Cancelled: { label: "Cancelled", className: "bg-black text-white" },
};
