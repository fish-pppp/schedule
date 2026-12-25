import type { ReactNode } from "react";

import { holidayCellText, holidayOn, isMarkedRestDay } from "@/lib/holidays";
import { monthKeyOf, shanghaiWeekdayIndex } from "@/lib/time";

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"] as const;

/** Seven columns starting on Monday. The caller decides what a day does when tapped. */
export function MonthGrid({ days, renderDay }: { days: string[]; renderDay: (day: string) => ReactNode }) {
  return (
    <div className="-mx-2">
      <div className="grid grid-cols-7 pb-1 text-center text-[13px] text-muted" aria-hidden="true">
        {WEEKDAYS.map((label) => (
          <div key={label}>{label}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">{days.map(renderDay)}</div>
    </div>
  );
}

export const dayCellClass = "press flex h-15 w-full flex-col items-center rounded-2xl pt-1";

export function DayFace({
  day,
  month,
  today,
  selected,
  marks,
}: {
  day: string;
  month: string;
  today: string;
  selected: boolean;
  marks: { key: string; color: string; maybe?: boolean }[];
}) {
  const inMonth = monthKeyOf(day) === month;
  const sunday = shanghaiWeekdayIndex(new Date(`${day}T12:00:00+08:00`)) === 0;
  const rest = isMarkedRestDay(day, sunday);
  const holiday = holidayOn(day);
  const tone = selected
    ? "bg-ink text-white"
    : day === today
      ? "bg-brand text-ink"
      : inMonth
        ? rest
          ? "text-rest"
          : "text-ink"
        : "text-faint";

  return (
    <>
      <span className={`font-num grid size-8 shrink-0 place-items-center rounded-full text-[19px] font-semibold ${tone}`}>
        {Number(day.slice(8, 10))}
      </span>
      <span className={`flex h-2 items-center justify-center gap-0.5 ${inMonth ? "" : "opacity-45"}`}>
        {marks.slice(0, 5).map((mark) => (
          <span
            key={mark.key}
            className="size-1.5 rounded-full"
            style={mark.maybe ? { boxShadow: `inset 0 0 0 1.5px ${mark.color}` } : { backgroundColor: mark.color }}
          />
        ))}
      </span>
      {holiday ? (
        <span className={`text-[11px] leading-3.5 font-medium ${!inMonth ? "text-faint" : holiday.off ? "text-rest" : "text-muted"}`}>
          {holidayCellText(day)}
        </span>
      ) : null}
    </>
  );
}
