import Link from "next/link";
import { Suspense } from "react";

import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { Fresh } from "@/components/fresh";
import { GroupTiles } from "@/components/group-tiles";
import { Icon } from "@/components/icons";
import { Loading } from "@/components/loading";
import { MissingPage } from "@/components/missing-page";
import { OutingForm } from "@/components/outing-form";
import { Page, RootHeader, SubHeader } from "@/components/page-header";
import { slotOn } from "@/lib/time-range";
import { currentShanghaiYmd, formatDay, isYmd } from "@/lib/time";
import { sectionTitleClass } from "@/lib/ui";
import { requireUser } from "@/server/guard";
import { listGroupMembers, listPlanTargets } from "@/server/queries";

export const metadata = { title: "约一下" };

type Search = Promise<{ date?: string; group?: string; with?: string }>;

export default function PlanPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Loading />}>
      <PlanContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PlanContent({ searchParams }: { searchParams: Search }) {
  const user = await requireUser();
  const params = await searchParams;
  const today = currentShanghaiYmd();
  const picked = params.date && isYmd(params.date) ? params.date : null;
  const date = picked ?? today;
  const hrefFor = (extra: Record<string, string> = {}) => {
    const query = new URLSearchParams(picked ? { date: picked, ...extra } : extra).toString();
    return query ? `/plan?${query}` : "/plan";
  };

  const { groups, friends } = await listPlanTargets(user.id);
  const friend = params.with ? friends.find((person) => person.userId === params.with) : undefined;
  if (params.with && !friend) {
    return <MissingPage title="找不到这个人" body="只能约已经和你在同一个搭子组里的人。" back={hrefFor()} />;
  }

  const shared = friend ? groups.filter((group) => friend.groupIds.includes(group.id)) : groups;
  if (params.group && !groups.some((group) => group.id === params.group)) {
    return <MissingPage title="找不到这个搭子组" body="它可能已经解散，或者你还不在里面。" back={hrefFor()} />;
  }
  const group = params.group
    ? shared.find((item) => item.id === params.group)
    : friend && shared.length === 1
      ? shared[0]
      : undefined;
  if (params.group && !group) {
    return <MissingPage title="这个人不在这组里" body="换一个你们共同的搭子组。" back={hrefFor()} />;
  }

  if (group) {
    return (
      <main id="main">
        <SubHeader title={friend ? `约${friend.name}` : `约${group.name}`} back={hrefFor()} />
        <Page className="pt-3">
          {friend ? <p className="mb-5 text-[15px] text-muted">记在「{group.name}」，别的组只会看到忙碌。</p> : null}
          <Fresh>
            <OutingForm
              key={`${group.id}-${friend?.userId ?? "group"}-${date}`}
              groupId={group.id}
              range={slotOn(date)}
              today={today}
              viewerId={user.id}
              members={await listGroupMembers(group.id)}
              initialSelected={friend ? [user.id, friend.userId] : [user.id]}
            />
          </Fresh>
        </Page>
      </main>
    );
  }

  if (friend) {
    return (
      <main id="main">
        <SubHeader title={`约${friend.name}`} back={hrefFor()} />
        <Page className="pt-3">
          <p className="mb-4 text-[15px] text-muted">你们有几个共同的组，这次记在哪个？别的组只会看到忙碌。</p>
          <GroupTiles groups={shared} friends={friends} href={(id) => hrefFor({ group: id, with: friend.userId })} />
        </Page>
      </main>
    );
  }

  return (
    <main id="main">
      <RootHeader title="约一下" note={picked ? `${formatDay(picked)}，约谁？` : "约谁？"} />
      <Page className="space-y-8 pt-5">
        {groups.length === 0 ? (
          <EmptyState title="还没有搭子可以约" body="先建一个组，把链接发给朋友。" href="/groups/new" action="新建搭子组" />
        ) : (
          <section>
            <h2 className={`${sectionTitleClass} mb-3`}>约一个组</h2>
            <GroupTiles groups={groups} friends={friends} href={(id) => hrefFor({ group: id })} />
          </section>
        )}
        {friends.length > 0 ? (
          <section>
            <h2 className={`${sectionTitleClass} mb-3`}>只约一个人</h2>
            <ul className="grid grid-cols-4 gap-x-2 gap-y-4">
              {friends.map((person) => (
                <li key={person.userId}>
                  <Link href={hrefFor({ with: person.userId })} className="press flex flex-col items-center gap-1.5">
                    <Avatar name={person.name} size="lg" />
                    <span className="w-full truncate text-center text-[14px]">{person.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <Link href={`/blocks/new?returnTo=/${picked ? `&date=${picked}` : ""}`} className="rows row press">
          <Icon name="clock" />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-medium">记一段我没空的时间</span>
            <span className="block text-[14px] text-muted">加班、出差，搭子就不会约在那会儿</span>
          </span>
          <Icon name="next" size={18} />
        </Link>
      </Page>
    </main>
  );
}
