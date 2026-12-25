"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";

import { Avatar } from "@/components/avatar";
import { HolidayNote } from "@/components/holiday-mark";
import { Icon } from "@/components/icons";
import { buildDayColumns, freeGaps, type DayColumn, type SliceEntry } from "@/lib/day-columns";
import { buttonClass } from "@/lib/ui";
import { formatDay } from "@/lib/time";
import type { VisibleEntry } from "@/lib/visibility";

const HOUR_PX = 48;
const TRACK = 24 * HOUR_PX;
const HOURS = Array.from({ length: 23 }, (_, hour) => hour + 1);

export type CalendarEntry = {
  id: string;
  level: VisibleEntry["level"];
  title: string | null;
  place: string | null;
  startAt: string;
  endAt: string;
  status?: string;
};

export type CalendarMember = {
  userId: string;
  name: string;
  color: string;
  entries: CalendarEntry[];
};

export function toSlice(entry: CalendarEntry): SliceEntry {
  return {
    level: entry.level,
    title: entry.title,
    place: entry.place,
    startAt: new Date(entry.startAt),
    endAt: new Date(entry.endAt),
    status: entry.status,
  };
}

/** One lane per person, 00:00 to 24:00. Yellow bands are the stretches they all have free. */
export function DayScreen({
  groupId,
  day,
  fromMinute,
  members,
  onClose,
}: {
  groupId: string;
  day: string;
  /** Free bands start no earlier than this, so today never offers a time already gone. */
  fromMinute: number;
  members: CalendarMember[];
  onClose: () => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const { lanes, gaps } = useMemo(() => {
    const people = members.map((member) => ({ ...member, entries: member.entries.map(toSlice) }));
    return {
      lanes: people.map((person) => ({ person, columns: buildDayColumns(day, [person]) })),
      gaps: freeGaps(buildDayColumns(day, people), fromMinute),
    };
  }, [day, members, fromMinute]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: Math.max(0, (Math.min(fromMinute, 17 * 60) / 60) * HOUR_PX - 12) });
  }, [day, fromMinute]);

  const newHref = `/groups/${groupId}/outings/new?date=${day}`;

  return (
    <>
      <header className="shrink-0 pt-[env(safe-area-inset-top,0px)]">
        <div className="mx-auto grid h-14 max-w-3xl grid-cols-[1fr_auto_1fr] items-center px-3">
          <button type="button" onClick={onClose} aria-label="关闭" className="press grid size-11 place-items-center">
            <Icon name="close" />
          </button>
          <h2 className="flex items-baseline gap-2 text-[17px] font-semibold">
            {formatDay(day)}
            <HolidayNote ymd={day} />
          </h2>
        </div>
        <p className="mx-auto max-w-3xl px-5 pb-3 text-center text-[15px]">
          {gaps.length === 0 ? (
            "23 点之前没有大家都空的整段时间"
          ) : (
            <>
              {members.length > 1 ? "都有空：" : "有空："}
              <span className="font-num text-[16px] font-medium">{gaps.map((gap) => `${gap.start}–${gap.end}`).join("，")}</span>
            </>
          )}
        </p>
      </header>

      <div ref={scroller} className="min-h-0 flex-1 overflow-auto overscroll-contain" tabIndex={0} role="region" aria-label="当天时间轴">
        <div className="mx-auto w-full max-w-3xl" style={{ minWidth: 48 + members.length * 72 + 12 }}>
          <div className="sticky top-0 z-20 flex border-b border-line bg-paper pr-3">
            <div className="sticky left-0 z-10 w-12 shrink-0 bg-paper" />
            {members.map((member) => (
              <div key={member.userId} className="flex min-w-0 flex-1 flex-col items-center gap-1 px-1 pt-1 pb-2">
                <Avatar name={member.name} color={member.color} />
                <span className="w-full truncate text-center text-[13px]">{member.name}</span>
              </div>
            ))}
          </div>
          <div className="flex pr-3" style={{ height: TRACK }}>
            <div className="font-num sticky left-0 z-10 w-12 shrink-0 bg-paper text-[13px] text-muted" aria-hidden="true">
              {HOURS.map((hour) => (
                <span key={hour} className="absolute right-2 -translate-y-1/2" style={{ top: hour * HOUR_PX }}>
                  {String(hour).padStart(2, "0")}:00
                </span>
              ))}
            </div>
            <div className="hours relative flex min-w-0 flex-1" style={{ ["--hour" as string]: `${HOUR_PX}px` }}>
              {gaps.map((gap) => (
                <Link
                  key={gap.start}
                  href={`${newHref}&start=${gap.start}&until=${gap.end}`}
                  aria-label={`${gap.start} 到 ${gap.end} 都有空，约这段`}
                  className="press absolute inset-x-0.5 z-0 flex flex-col items-center justify-center rounded-2xl bg-brand-soft text-center shadow-[inset_0_0_0_2px_var(--color-brand)]"
                  style={{ top: gap.startRatio * TRACK + 2, height: (gap.endRatio - gap.startRatio) * TRACK - 4 }}
                >
                  <span className="sticky left-12 text-[15px] font-semibold">
                    {members.length > 1 ? "都有空" : "有空"}{" "}
                    <span className="font-num text-[16px]">
                      {gap.start}–{gap.end}
                    </span>
                  </span>
                  {gap.endRatio - gap.startRatio >= 1.5 / 24 ? <span className="text-[13px] text-ink/70">点这里约</span> : null}
                </Link>
              ))}
              {lanes.map((lane) => (
                <div key={lane.person.userId} className="pointer-events-none relative min-w-0 flex-1">
                  {lane.columns.map((column) => (
                    <LaneBlock key={column.startRatio} column={column} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="shrink-0 border-t border-line pb-[env(safe-area-inset-bottom,0px)]">
        <div className="mx-auto max-w-lg px-5 py-3">
          <Link href={newHref} className={`${buttonClass} w-full`}>
            约这一天
          </Link>
        </div>
      </div>
    </>
  );
}

function LaneBlock({ column }: { column: DayColumn }) {
  const person = column.people[0];
  if (!person) return null;
  const height = (column.endRatio - column.startRatio) * TRACK;
  return (
    <div
      className={`solid absolute inset-x-0.5 overflow-clip rounded-xl px-2 py-1 text-[13px] leading-tight ${person.uncertain ? "maybe" : ""}`}
      style={{ ["--c" as string]: person.color, top: column.startRatio * TRACK + 1, height: height - 2 }}
    >
      <div className={height >= 160 ? "sticky top-20" : undefined}>
        <p className={`font-semibold ${height >= 44 ? "line-clamp-2" : "truncate"}`}>{person.label}</p>
        {height >= 60 ? <p className="mt-0.5 line-clamp-2 text-white/90">{person.timeLabel}</p> : <p className="sr-only">{person.timeLabel}</p>}
        {height >= 100 && person.notes ? <p className="mt-0.5 line-clamp-2 text-white/90">{person.notes}</p> : null}
      </div>
    </div>
  );
}
