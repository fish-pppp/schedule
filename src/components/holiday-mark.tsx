import { holidayOn, holidayPhrase } from "@/lib/holidays";

/** Holiday name after a day heading. Red on a day off, grey on a makeup workday. */
export function HolidayNote({ ymd }: { ymd: string }) {
  const text = holidayPhrase(ymd);
  const holiday = holidayOn(ymd);
  if (!text || !holiday) return null;
  return <span className={`text-[14px] font-medium ${holiday.off ? "text-rest" : "text-muted"}`}>{text}</span>;
}
