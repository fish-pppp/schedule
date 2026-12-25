import Link from "next/link";

import { DayFace, MonthGrid, dayCellClass } from "@/components/month-grid";
import { summarizeDay, type AgendaDay } from "@/lib/agenda";
import { holidayPhrase } from "@/lib/holidays";
import { formatDay } from "@/lib/time";

export function AgendaMonth({
  month,
  today,
  grid,
  agenda,
  selected,
}: {
  month: string;
  today: string;
  grid: string[];
  agenda: AgendaDay[];
  selected: string | null;
}) {
  const byDay = new Map(agenda.map((day) => [day.ymd, day]));

  return (
    <MonthGrid
      days={grid}
      renderDay={(day) => {
        const entry = byDay.get(day);
        const summary = entry ? summarizeDay(entry) : null;
        return (
          <Link
            key={day}
            href={`/?view=calendar&month=${month}&day=${day}`}
            replace
            scroll={false}
            className={dayCellClass}
            aria-current={day === selected ? "date" : undefined}
            aria-label={labelFor(day, summary)}
          >
            <DayFace
              day={day}
              month={month}
              today={today}
              selected={day === selected}
              marks={(summary?.mine ?? []).map((item) => ({ key: item.key, color: item.color }))}
            />
          </Link>
        );
      }}
    />
  );
}

function labelFor(day: string, summary: ReturnType<typeof summarizeDay> | null): string {
  const when = [formatDay(day), holidayPhrase(day)].filter(Boolean).join("，");
  const bits = [
    ...(summary?.mine ?? []).map((item) => item.title),
    ...(summary?.others ?? []).map((item) => `${item.names.join("、")} ${item.label}`),
  ];
  return `${when}，${bits.length === 0 ? "没有安排" : bits.join("，")}`;
}
