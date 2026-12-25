import Link from "next/link";
import { Suspense } from "react";

import { AgendaList, DayEntries } from "@/components/agenda-list";
import { AgendaMonth } from "@/components/agenda-month";
import { EmptyState } from "@/components/empty-state";
import { HolidayNote } from "@/components/holiday-mark";
import { Icon } from "@/components/icons";
import { Loading } from "@/components/loading";
import { MonthNav } from "@/components/month-nav";
import { Page } from "@/components/page-header";
import { ThemeColor } from "@/components/theme-color";
import { agendaDayTitle, withFreeDays, type AgendaDay } from "@/lib/agenda";
import { currentShanghaiYmd, dayBounds, formatDay, isMonthKey, isYmd, monthGrid, monthKeyOf } from "@/lib/time";
import { requireUser } from "@/server/guard";
import { countOpenInvites, getAgenda } from "@/server/queries";

const SOON = 7;

type Search = Promise<{ view?: string; month?: string; day?: string }>;

export default function HomePage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Loading />}>
      <HomeContent searchParams={searchParams} />
    </Suspense>
  );
}

async function HomeContent({ searchParams }: { searchParams: Search }) {
  const user = await requireUser();
  const params = await searchParams;
  const today = currentShanghaiYmd();
  if (params.view === "calendar") {
    const month = params.month && isMonthKey(params.month) ? params.month : monthKeyOf(today);
    return <CalendarView userId={user.id} today={today} month={month} day={params.day} />;
  }

  const [agenda, invites] = await Promise.all([getAgenda(user.id), countOpenInvites(user.id)]);
  const days = withFreeDays(agenda.days, today, SOON);

  return (
    <main id="main">
      <HomeHeader today={today} calendar={false} />
      <WeekStrip days={days.slice(0, SOON)} today={today} />
      <Page>
        {invites > 0 ? (
          <Link href="/inbox" className="press mt-4 flex min-h-14 items-center gap-3 rounded-2xl bg-ink px-4 text-white">
            <Icon name="inbox" size={22} />
            <span className="flex-1 text-[16px] font-medium">有 {invites} 个邀请等你回复</span>
            <Icon name="next" size={18} />
          </Link>
        ) : null}
        {agenda.hasGroups || agenda.days.length > 0 ? (
          <AgendaList days={days} />
        ) : (
          <EmptyState
            title="先拉一个搭子组"
            body="建好后把链接发给朋友，就能看到彼此哪天有空，一起约。"
            href="/groups/new"
            action="新建搭子组"
          />
        )}
      </Page>
    </main>
  );
}

async function CalendarView({ userId, today, month, day }: { userId: string; today: string; month: string; day?: string }) {
  const grid = monthGrid(month);
  const first = grid[0] ?? `${month}-01`;
  const last = grid.at(-1) ?? first;
  const agenda = await getAgenda(userId, { start: dayBounds(first).start, end: dayBounds(last).end });
  const selected = day && isYmd(day) && grid.includes(day) ? day : monthKeyOf(today) === month ? today : `${month}-01`;
  const picked: AgendaDay = agenda.days.find((item) => item.ymd === selected) ?? {
    ymd: selected,
    ...agendaDayTitle(selected, today),
    mine: [],
    others: [],
  };

  return (
    <main id="main">
      <HomeHeader today={today} calendar />
      <Page className="pt-4">
        <MonthNav month={month} current={monthKeyOf(today)} href={(next) => `/?view=calendar&month=${next}`} />
        <div className="mt-2">
          <AgendaMonth month={month} today={today} grid={grid} agenda={agenda.days} selected={selected} />
        </div>
        <section className="mt-3 border-t border-line pt-4">
          <h2 className="mb-2 flex items-baseline gap-2 text-[17px] font-semibold">
            {formatDay(selected)}
            <HolidayNote ymd={selected} />
          </h2>
          <DayEntries day={picked} />
        </section>
      </Page>
    </main>
  );
}

function HomeHeader({ today, calendar }: { today: string; calendar: boolean }) {
  const [date = "", weekday = ""] = formatDay(today).split(" ");
  const tab = (on: boolean) =>
    `press grid h-10 place-items-center rounded-full px-4.5 text-[15px] ${on ? "bg-ink font-semibold text-white" : "font-medium text-ink"}`;
  return (
    <header className="bg-brand pt-[env(safe-area-inset-top,0px)]">
      <ThemeColor color="#ffd42e" />
      <div className="mx-auto flex max-w-lg items-center justify-between gap-4 px-5 pt-5 pb-4">
        <h1 className="flex items-center gap-3">
          <span className="font-num text-[56px] leading-none font-semibold" aria-hidden="true">
            {Number(today.slice(8, 10))}
          </span>
          <span className="text-[16px] leading-snug font-semibold">
            <span className="block">{weekday}</span>
            <span className="block" aria-hidden="true">
              {Number(today.slice(5, 7))}月
            </span>
            <span className="sr-only">{date}，日程</span>
          </span>
        </h1>
        <nav className="flex rounded-full bg-white/65 p-1" aria-label="日程视图">
          <Link href="/" aria-current={calendar ? undefined : "page"} className={tab(!calendar)}>
            列表
          </Link>
          <Link href="/?view=calendar" aria-current={calendar ? "page" : undefined} className={tab(calendar)}>
            月历
          </Link>
        </nav>
      </div>
    </header>
  );
}

/** The next seven days at a glance. Tapping one jumps to it in the list. */
function WeekStrip({ days, today }: { days: AgendaDay[]; today: string }) {
  return (
    <nav className="sticky top-0 z-20 bg-brand" aria-label="接下来七天">
      <ul className="mx-auto grid max-w-lg grid-cols-7 px-3 pb-3">
        {days.map((day) => (
          <li key={day.ymd}>
            <a
              href={`#day-${day.ymd}`}
              aria-label={`${formatDay(day.ymd)}，${day.mine.length === 0 ? "你有空" : `你有 ${day.mine.length} 个安排`}`}
              className={`press flex h-16 flex-col items-center justify-center rounded-2xl ${day.ymd === today ? "bg-white" : ""}`}
            >
              <span className="text-[13px]">{day.ymd === today ? "今" : formatDay(day.ymd).slice(-1)}</span>
              <span className="font-num text-[21px] leading-6 font-semibold">{Number(day.ymd.slice(8, 10))}</span>
              <span className="flex h-1.5 gap-0.5" aria-hidden="true">
                {day.mine.slice(0, 3).map((item) => (
                  <span key={item.key} className="size-1.5 rounded-full bg-ink" />
                ))}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
