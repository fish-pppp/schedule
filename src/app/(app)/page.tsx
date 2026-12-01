import Link from "next/link";
import { Suspense } from "react";

import { AgendaList } from "@/components/agenda-list";
import { AgendaMonth } from "@/components/agenda-month";
import { HolidayNote } from "@/components/holiday-mark";
import { Loading } from "@/components/loading";
import { agendaDayTitle } from "@/lib/agenda";
import { addMonths, currentShanghaiYmd, dayBounds, formatMonthTitle, isMonthKey, isYmd, monthGrid, monthKeyOf } from "@/lib/time";
import { requireUser } from "@/server/guard";
import { getAgenda } from "@/server/queries";

export default function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; month?: string; day?: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <HomeContent searchParams={searchParams} />
    </Suspense>
  );
}

async function HomeContent({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; month?: string; day?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const calendar = params.view === "calendar";
  const today = currentShanghaiYmd();
  const month = params.month && isMonthKey(params.month) ? params.month : monthKeyOf(today);
  const grid = monthGrid(month);
  const first = grid[0] ?? `${month}-01`;
  const last = grid.at(-1) ?? first;
  const agenda = calendar
    ? await getAgenda(user.id, { start: dayBounds(first).start, end: dayBounds(last).end })
    : await getAgenda(user.id);
  const selected = calendar && params.day && isYmd(params.day) && grid.includes(params.day) ? params.day : null;
  const selectedDay = selected ? agenda.days.find((day) => day.ymd === selected) : undefined;

  return (
    <main id="main" className="mx-auto max-w-lg">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="page-title">日程</h1>
        <div className="flex items-center gap-1">
          <Link href="/blocks" className="back-link px-2">
            占用
          </Link>
          <Link href={`/plan?date=${selected ?? agenda.today}`} className="action-pill">
            约一下
          </Link>
        </div>
      </div>

      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="segment" role="tablist" aria-label="日程视图">
          <Link href="/" role="tab" aria-selected={!calendar} className={calendar ? undefined : "is-on"}>
            列表
          </Link>
          <Link
            href={`/?view=calendar&month=${month}`}
            role="tab"
            aria-selected={calendar}
            className={calendar ? "is-on" : undefined}
          >
            日历
          </Link>
        </div>
        {calendar ? (
          <div className="flex shrink-0 items-center whitespace-nowrap rounded-full bg-card px-0.5 text-[14px] font-semibold shadow-[0_0_0_0.5px_rgba(26,25,22,0.06)]">
            <Link
              className="grid size-8 place-items-center text-[20px] leading-none text-accent"
              href={`/?view=calendar&month=${addMonths(month, -1)}`}
              aria-label="上个月"
            >
              ‹
            </Link>
            <span className="px-0.5">{formatMonthTitle(month)}</span>
            <Link
              className="grid size-8 place-items-center text-[20px] leading-none text-accent"
              href={`/?view=calendar&month=${addMonths(month, 1)}`}
              aria-label="下个月"
            >
              ›
            </Link>
          </div>
        ) : null}
      </div>

      {calendar ? (
        <>
          {month !== monthKeyOf(today) ? (
            <p className="mb-2 text-right text-[14px]">
              <Link href="/?view=calendar" className="font-medium text-accent">
                回到本月
              </Link>
            </p>
          ) : null}
          <AgendaMonth month={month} today={today} grid={grid} agenda={agenda.days} selected={selected} />
          {selected ? (
            <div className="mt-6">
              {selectedDay ? (
                <AgendaList days={[selectedDay]} />
              ) : (
                <EmptyDay ymd={selected} today={today} />
              )}
            </div>
          ) : (
            <p className="quiet-note mt-3">点一天，查看当天的安排。</p>
          )}
        </>
      ) : agenda.days.length === 0 ? (
        <p className="quiet-note">
          还没有安排。{" "}
          <Link href={`/plan?date=${agenda.today}`} className="font-medium text-accent">
            约一下
          </Link>
        </p>
      ) : (
        <AgendaList days={agenda.days} />
      )}
    </main>
  );
}

function EmptyDay({ ymd, today }: { ymd: string; today: string }) {
  const heading = agendaDayTitle(ymd, today);
  return (
    <section>
      <div className="mb-2 px-0.5">
        <h2 className="text-[17px] font-semibold tracking-tight">{heading.title}</h2>
        {heading.subtitle ? <p className="text-[13px] text-muted">{heading.subtitle}</p> : null}
        <HolidayNote ymd={ymd} />
      </div>
      <p className="quiet-note">
        这天没有安排。{" "}
        <Link href={`/plan?date=${ymd}`} className="font-medium text-accent">
          约一下
        </Link>
      </p>
    </section>
  );
}
