import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import { GroupTiles } from "@/components/group-tiles";
import { Icon } from "@/components/icons";
import { Loading } from "@/components/loading";
import { Page, RootHeader } from "@/components/page-header";
import { requireUser } from "@/server/guard";
import { listPlanTargets } from "@/server/queries";

export const metadata = { title: "搭子组" };

export default function GroupsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <GroupsContent />
    </Suspense>
  );
}

async function GroupsContent() {
  const user = await requireUser();
  const { groups, friends } = await listPlanTargets(user.id);

  return (
    <main id="main">
      <RootHeader
        title="搭子组"
        action={
          <Link
            href="/groups/new"
            className="press flex h-11 shrink-0 items-center gap-1 rounded-full bg-ink pr-4.5 pl-3.5 text-[15px] font-semibold text-white"
          >
            <Icon name="plus" size={20} />
            新建
          </Link>
        }
      />
      <Page className="pt-5">
        {groups.length === 0 ? (
          <EmptyState
            title="先拉一个搭子组"
            body="建好后把链接发给朋友，就能看到彼此哪天有空。"
            href="/groups/new"
            action="新建搭子组"
          />
        ) : (
          <GroupTiles groups={groups} friends={friends} href={(id) => `/groups/${id}`} />
        )}
      </Page>
    </main>
  );
}
