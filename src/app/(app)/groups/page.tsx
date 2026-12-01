import Link from "next/link";
import { Suspense } from "react";

import { GroupRows } from "@/components/group-rows";
import { Loading } from "@/components/loading";
import { getHome } from "@/server/queries";
import { requireUser } from "@/server/guard";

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
  const data = await getHome(user.id);
  const counts = new Map(data.counts.map((row) => [row.groupId, Number(row.total)]));

  return (
    <main id="main" className="mx-auto max-w-lg">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="page-title">搭子组</h1>
        <Link href="/groups/new" className="action-pill">
          新建
        </Link>
      </div>
      {data.groups.length === 0 ? (
        <p className="quiet-note">
          还没有组。{" "}
          <Link href="/groups/new" className="font-medium text-accent">
            建一个
          </Link>
        </p>
      ) : (
        <GroupRows
          groups={data.groups.map((group) => ({
            id: group.id,
            name: group.name,
            color: group.color,
            count: counts.get(group.id) ?? 1,
          }))}
        />
      )}
    </main>
  );
}
