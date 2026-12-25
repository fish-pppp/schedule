import { addDays, shanghaiWeekdayIndex, shanghaiYmd, formatClock, isWholeDays } from "./time.ts";

/** What the date and time rows hold. For whole days, `endDate` is the last day itself. */
export type TimeRange = {
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  whole: boolean;
};

function instant(date: string, time: string): number {
  return Date.parse(`${date}T${time}:00+08:00`);
}

/** Moves the start and carries the end along, so the length stays the same. */
export function moveStart(range: TimeRange, next: { startDate?: string; startTime?: string }): TimeRange {
  const startDate = next.startDate ?? range.startDate;
  const startTime = next.startTime ?? range.startTime;
  if (range.whole) {
    const days = Math.max(0, Math.round((instant(range.endDate, "00:00") - instant(range.startDate, "00:00")) / 86_400_000));
    return { ...range, startDate, startTime, endDate: addDays(startDate, days) };
  }
  const length = instant(range.endDate, range.endTime) - instant(range.startDate, range.startTime);
  if (!(length > 0)) return { ...range, startDate, startTime };
  const end = new Date(instant(startDate, startTime) + length);
  return { ...range, startDate, startTime, endDate: shanghaiYmd(end), endTime: formatClock(end) };
}

/** The values the server parses: whole days run from midnight to the midnight after the last day. */
export function submittedRange(range: TimeRange) {
  if (!range.whole) {
    const { startDate, startTime, endDate, endTime } = range;
    return { startDate, startTime, endDate, endTime };
  }
  return { startDate: range.startDate, startTime: "00:00", endDate: addDays(range.endDate, 1), endTime: "00:00" };
}

export function isBackwards(range: TimeRange): boolean {
  const value = submittedRange(range);
  return instant(value.endDate, value.endTime) <= instant(value.startDate, value.startTime);
}

export function rangeFrom(start: Date, end: Date): TimeRange {
  const whole = isWholeDays(start, end);
  return {
    startDate: shanghaiYmd(start),
    startTime: whole ? "14:00" : formatClock(start),
    endDate: whole ? addDays(shanghaiYmd(end), -1) : shanghaiYmd(end),
    endTime: whole ? "16:00" : formatClock(end),
    whole,
  };
}

/** Shortcuts above the date rows: today, tomorrow, and the coming weekend. */
export function quickDays(today: string): { ymd: string; label: string }[] {
  const picks = [
    { ymd: today, label: "今天" },
    { ymd: addDays(today, 1), label: "明天" },
  ];
  for (let offset = 2; offset < 9 && picks.length < 4; offset += 1) {
    const ymd = addDays(today, offset);
    const weekday = shanghaiWeekdayIndex(new Date(`${ymd}T12:00:00+08:00`));
    if (weekday === 6) picks.push({ ymd, label: "周六" });
    if (weekday === 0) picks.push({ ymd, label: "周日" });
  }
  return picks;
}

function isClock(value: string | undefined): value is string {
  return value !== undefined && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** A two-hour slot on `date`. From a free gap it starts with the gap and stops where the gap does. */
export function slotOn(date: string, start?: string, until?: string): TimeRange {
  const slot = moveStart(
    { startDate: date, startTime: "14:00", endDate: date, endTime: "16:00", whole: false },
    { startTime: isClock(start) ? start : "14:00" },
  );
  if (!isClock(until) || until <= slot.startTime) return slot;
  if (slot.endDate > date || slot.endTime > until) return { ...slot, endDate: date, endTime: until };
  return slot;
}
