"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { Avatar } from "@/components/avatar";
import { DayScreen, toSlice, type CalendarMember } from "@/components/day-screen";
import { HolidayNote } from "@/components/holiday-mark";
import { DayFace, MonthGrid, dayCellClass } from "@/components/month-grid";
import { Sheet } from "@/components/sheet";
import { buildDayColumns, type DayColumnPerson } from "@/lib/day-columns";
import { holidayPhrase } from "@/lib/holidays";
import { buttonClass, secondaryButtonClass } from "@/lib/ui";
import { formatClock, formatDay, monthKeyOf } from "@/lib/time";

type DayPerson = { member: CalendarMember; stretches: DayColumnPerson[] };

/** Month of dots, then who is free on the chosen day, then that day hour by hour. */
export function MonthBoard({
  groupId,
  month,
  today,
  days,
  members,
  viewerId,
}: {
  groupId: string;
  month: string;
  today: string;
  days: string[];
  viewerId: string;
  members: CalendarMember[];
}) {
  const [picked, setPicked] = useState(monthKeyOf(today) === month ? today : `${month}-01`);
  const [timeline, setTimeline] = useState<number | null>(null);

  const byDay = useMemo(() => {
    const people = members.map((member) => ({
      member,
      slices: member.entries.map(toSlice).sort((a, b) => a.startAt.getTime() - b.startAt.getTime()),
    }));
    return new Map(
      days.map((day) => [
        day,
        people.map(
          ({ member, slices }): DayPerson => ({
            member,
            // Entry by entry, so two that overlap stay two plain lines.
            stretches: slices.flatMap((slice) =>
              buildDayColumns(day, [{ ...member, entries: [slice] }]).flatMap((column) => column.people),
            ),
          }),
        ),
      ]),
    );
  }, [days, members]);

  const people = byDay.get(picked) ?? [];
  const free = people.filter((person) => person.stretches.length === 0);

  return (
    <>
      <MonthGrid
        days={days}
        renderDay={(day) => {
          const busy = (byDay.get(day) ?? []).filter((person) => person.stretches.length > 0);
          return (
            <button
              key={day}
              type="button"
              className={dayCellClass}
              aria-pressed={day === picked}
              aria-label={dayLabel(day, busy)}
              onClick={() => setPicked(day)}
            >
              <DayFace
                day={day}
                month={month}
                today={today}
                selected={day === picked}
                marks={busy.map(({ member, stretches }) => ({
                  key: member.userId,
                  color: member.color,
                  maybe: stretches.every((stretch) => stretch.uncertain),
                }))}
              />
            </button>
          );
        }}
      />

      <section className="mt-3 border-t border-line pt-4" aria-live="polite">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="flex items-baseline gap-2 text-[17px] font-semibold">
            {formatDay(picked)}
            <HolidayNote ymd={picked} />
          </h2>
          <p className="shrink-0 text-[15px] font-medium">
            {members.length === 1
              ? free.length === 1
                ? "整天有空"
                : "有安排"
              : free.length === members.length
                ? "整天都有空"
                : free.length === 0
                  ? "都有安排"
                  : `${free.length} 人整天有空`}
          </p>
        </div>
        <ul className="mt-2">
          {people.map(({ member, stretches }) => (
            <li key={member.userId} className="flex min-h-13 items-center gap-3 py-1.5">
              <Avatar name={member.name} color={member.color} />
              <span className="min-w-0 flex-1 truncate text-[16px]">
                {member.name}
                {member.userId === viewerId ? <span className="text-muted">（我）</span> : null}
              </span>
              {stretches.length === 0 ? (
                <span className="rounded-full bg-brand-soft px-3 py-1 text-[14px] font-medium">有空</span>
              ) : (
                <span className="max-w-[60%] min-w-0 text-right">
                  {stretches.map((stretch, index) => (
                    <span key={index} className="block truncate text-[14px]">
                      {stretch.label}{" "}
                      <span className="font-num text-[15px] text-muted">
                        {stretch.timeLabel.startsWith("00:00–24:00") ? "全天" : stretch.timeLabel}
                      </span>
                    </span>
                  ))}
                </span>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <button
            type="button"
            className={secondaryButtonClass}
            onClick={() => setTimeline(picked === today ? nextHalfHour() : 8 * 60)}
          >
            找共同空档
          </button>
          <Link href={`/groups/${groupId}/outings/new?date=${picked}`} className={buttonClass}>
            约这天
          </Link>
        </div>
      </section>

      <Sheet open={timeline !== null} onClose={() => setTimeline(null)} label={`${formatDay(picked)}的时间轴`} full>
        <DayScreen
          groupId={groupId}
          day={picked}
          fromMinute={timeline ?? 0}
          members={members}
          onClose={() => setTimeline(null)}
        />
      </Sheet>
    </>
  );
}

function nextHalfHour(): number {
  const [hour = 0, minute = 0] = formatClock(new Date()).split(":").map(Number);
  return Math.max(8 * 60, Math.ceil((hour * 60 + minute) / 30) * 30);
}

function dayLabel(day: string, busy: DayPerson[]): string {
  const when = [formatDay(day), holidayPhrase(day)].filter(Boolean).join("，");
  if (busy.length === 0) return `${when}，都有空`;
  return `${when}，${busy.map(({ member, stretches }) => `${member.name} ${stretches[0]?.label ?? "忙碌"}`).join("，")}`;
}
