import Link from "next/link";
import { Suspense } from "react";

import { Avatar } from "@/components/avatar";
import type { CalendarEntry } from "@/components/day-screen";
import { GroupSettings } from "@/components/group-settings";
import { Icon } from "@/components/icons";
import { InviteButton } from "@/components/invite-button";
import { Loading } from "@/components/loading";
import { MissingPage } from "@/components/missing-page";
import { MonthBoard } from "@/components/month-board";
import { MonthNav } from "@/components/month-nav";
import { Page } from "@/components/page-header";
import { ThemeColor } from "@/components/theme-color";
import { deepColor, memberColor } from "@/lib/colors";
import { currentShanghaiYmd, formatRange, monthKeyOf } from "@/lib/time";
import { requireUser } from "@/server/guard";
import { getGroupPage } from "@/server/queries";
import type { VisibleEntry } from "@/lib/visibility";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ month?: string }> };

export default function GroupPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <GroupContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function GroupContent({ params, searchParams }: Props) {
  const user = await requireUser();
  const { id } = await params;
  const { month } = await searchParams;
  const data = await getGroupPage(user.id, id, month);

  if (!data) {
    return <MissingPage title="找不到这个搭子组" body="它可能已经解散，或者你还不在里面。" back="/groups" />;
  }

  const today = currentShanghaiYmd();
  const here = `/groups/${id}?month=${data.month}`;
  const members = data.members.map((member, index) => ({
    userId: member.userId,
    name: member.name,
    color: memberColor(index),
    entries: member.entries.map(toCalendarEntry),
  }));
  const next = data.outings[0];

  return (
    <main id="main">
      <header className="solid pt-[env(safe-area-inset-top,0px)]" style={{ ["--c" as string]: data.group.color }}>
        <ThemeColor color={deepColor(data.group.color)} />
        <div className="mx-auto max-w-lg px-5 pb-5">
          <div className="-mx-2 flex h-14 items-center justify-between">
            <Link href="/groups" aria-label="返回搭子组" className="press grid size-11 place-items-center rounded-full">
              <Icon name="back" />
            </Link>
            <GroupSettings
              groupId={id}
              name={data.group.name}
              blocksHref={`/blocks/new?returnTo=${encodeURIComponent(here)}`}
              sole={members.length <= 1}
            />
          </div>
          <div className="flex items-center justify-between gap-4">
            <h1 className="line-clamp-2 min-w-0 text-[28px] leading-tight break-words font-bold">{data.group.name}</h1>
            <InviteButton
              path={`/join/${data.group.inviteCode}`}
              groupName={data.group.name}
              className="press flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[15px] font-semibold text-ink"
            />
          </div>
          <ul className="no-scrollbar -mx-5 mt-3 flex gap-4 overflow-x-auto px-5 pt-1" aria-label="成员">
            {members.map((member) => (
              <li key={member.userId} className="flex w-12 shrink-0 flex-col items-center gap-1.5">
                <Avatar name={member.name} color={member.color} size="md" className="ring-2 ring-white" />
                <span className="w-full truncate text-center text-[13px]">
                  {member.userId === data.viewerId ? "我" : member.name}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </header>

      <Page className="pt-4">
        {next ? (
          <Link
            href={`/groups/${id}/outings?month=${data.month}`}
            className="tint press mb-3 flex min-h-16 items-center gap-3 rounded-2xl px-4 py-2.5"
            style={{ ["--c" as string]: data.group.color }}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-semibold">下一次：{next.title}</span>
              <span className="font-num mt-0.5 block truncate text-[15px]">{formatRange(next.startAt, next.endAt)}</span>
            </span>
            <span className="shrink-0 text-[14px]">共 {data.outings.length} 个</span>
            <Icon name="next" size={18} />
          </Link>
        ) : null}
        <MonthNav month={data.month} current={monthKeyOf(today)} href={(target) => `/groups/${id}?month=${target}`} />
        <div className="mt-2">
          <MonthBoard
            key={data.month}
            groupId={id}
            month={data.month}
            today={today}
            days={data.days}
            members={members}
            viewerId={data.viewerId}
          />
        </div>
      </Page>
    </main>
  );
}

function toCalendarEntry(entry: VisibleEntry): CalendarEntry {
  return {
    id: entry.id,
    level: entry.level,
    title: entry.title,
    place: entry.place,
    startAt: entry.startAt.toISOString(),
    endAt: entry.endAt.toISOString(),
    status: entry.status ?? undefined,
  };
}
