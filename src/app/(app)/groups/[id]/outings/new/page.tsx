import { Suspense } from "react";

import { Fresh } from "@/components/fresh";
import { Loading } from "@/components/loading";
import { MissingPage } from "@/components/missing-page";
import { OutingForm } from "@/components/outing-form";
import { Page, SubHeader } from "@/components/page-header";
import { slotOn } from "@/lib/time-range";
import { currentShanghaiYmd, isYmd, monthKeyOf } from "@/lib/time";
import { requireGroupMember, requireUser } from "@/server/guard";
import { listGroupMembers } from "@/server/queries";

export const metadata = { title: "约行程" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string; start?: string; until?: string }>;
};

export default function NewOutingPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <NewOutingContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function NewOutingContent({ params, searchParams }: Props) {
  const user = await requireUser();
  const { id } = await params;
  const { date, start, until } = await searchParams;
  const access = await requireGroupMember(id, user.id);

  if (!access) {
    return <MissingPage title="找不到这个搭子组" body="它可能已经解散，或者你还不在里面。" back="/groups" />;
  }

  const today = currentShanghaiYmd();
  const day = date && isYmd(date) ? date : today;

  return (
    <main id="main">
      <SubHeader title={`约${access.groupName}`} back={`/groups/${id}?month=${monthKeyOf(day)}`} />
      <Page className="pt-3">
        <Fresh>
          <OutingForm
            key={`${day}${start}${until}`}
            groupId={id}
            range={slotOn(day, start, until)}
            today={today}
            viewerId={user.id}
            members={await listGroupMembers(id)}
          />
        </Fresh>
      </Page>
    </main>
  );
}
