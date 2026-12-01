import Link from "next/link";
import { Suspense } from "react";

import type { CalendarEntry } from "@/components/day-screen";
import { GroupInfo } from "@/components/group-info";
import { Chevron } from "@/components/group-rows";
import { Loading } from "@/components/loading";
import { MonthBoard } from "@/components/month-board";
import { memberColor } from "@/lib/colors";
import { addMonths, currentShanghaiYmd, formatMonthTitle } from "@/lib/time";
import { requireUser } from "@/server/guard";
import { getGroupPage } from "@/server/queries";
import type { VisibleEntry } from "@/lib/visibility";

export default function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <GroupContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function GroupContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { month } = await searchParams;
  const data = await getGroupPage(user.id, id, month);

  if (!data) {
    return (
      <main id="main" className="space-y-3">
        <h1 className="page-title">找不到这个搭子组</h1>
        <p className="text-sm text-muted">它可能不存在，或者你还不在里面。</p>
        <Link href="/" className="back-link">
          回到首页
        </Link>
      </main>
    );
  }

  const members = data.members.map((member, index) => ({
    userId: member.userId,
    name: member.name,
    color: memberColor(index),
    entries: member.entries.map(toCalendarEntry),
  }));
  const outingsHref = `/groups/${id}/outings?month=${data.month}`;

  return (
    <main id="main" className="flex flex-col gap-3">
      <GroupInfo
        groupId={id}
        name={data.group.name}
        color={data.group.color}
        inviteCode={data.group.inviteCode}
        blocksHref={`/blocks/new?returnTo=${encodeURIComponent(`/groups/${id}?month=${data.month}`)}`}
        sole={data.members.length <= 1}
      />

      <div className="flex shrink-0 items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold tracking-tight">{formatMonthTitle(data.month)}</h2>
        <div className="flex shrink-0 items-center whitespace-nowrap rounded-full bg-card px-0.5 text-[14px] font-medium text-accent shadow-[0_0_0_0.5px_rgba(26,25,22,0.06)]">
          <Link className="grid size-8 place-items-center text-[20px] leading-none" href={`/groups/${id}?month=${addMonths(data.month, -1)}`} aria-label="上个月">
            ‹
          </Link>
          <Link className="px-1" href={`/groups/${id}`}>
            今天
          </Link>
          <Link className="grid size-8 place-items-center text-[20px] leading-none" href={`/groups/${id}?month=${addMonths(data.month, 1)}`} aria-label="下个月">
            ›
          </Link>
        </div>
      </div>

      <MonthBoard
        groupId={id}
        month={data.month}
        today={currentShanghaiYmd()}
        days={data.days}
        members={members}
        viewerId={data.viewerId}
      />

      <Link href={outingsHref} className="inset-group inset-row shrink-0">
        <span className="min-w-0 flex-1 text-[17px]">后续行程</span>
        {data.outings.length > 0 ? (
          <span className="text-[15px] text-muted tabular-nums">{data.outings.length}</span>
        ) : null}
        <Chevron />
      </Link>
    </main>
  );
}

function toCalendarEntry(entry: VisibleEntry): CalendarEntry {
  return {
    id: entry.id,
    source: entry.source,
    level: entry.level,
    title: entry.title,
    place: entry.place,
    startAt: entry.startAt.toISOString(),
    endAt: entry.endAt.toISOString(),
    userId: entry.userId,
    groupId: entry.groupId ?? undefined,
    status: entry.status ?? undefined,
  };
}
