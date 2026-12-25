import { Suspense } from "react";

import { Loading } from "@/components/loading";
import { MissingPage } from "@/components/missing-page";
import { OutingList } from "@/components/outing-list";
import { Page, SubHeader } from "@/components/page-header";
import { requireUser } from "@/server/guard";
import { getGroupPage } from "@/server/queries";

export const metadata = { title: "约好的行程" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ month?: string }> };

export default function GroupOutingsPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <OutingsContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function OutingsContent({ params, searchParams }: Props) {
  const user = await requireUser();
  const { id } = await params;
  const { month } = await searchParams;
  const data = await getGroupPage(user.id, id, month);

  if (!data) {
    return <MissingPage title="找不到这个搭子组" body="它可能已经解散，或者你还不在里面。" back="/groups" />;
  }

  return (
    <main id="main">
      <SubHeader title={`${data.group.name}的行程`} back={`/groups/${id}?month=${data.month}`} />
      <Page>
        <OutingList
          groupId={id}
          color={data.group.color}
          outings={data.outings}
          members={data.members}
          viewerId={data.viewerId}
          canModerate={data.group.role === "owner"}
          returnTo={`/groups/${id}/outings?month=${data.month}`}
        />
      </Page>
    </main>
  );
}
