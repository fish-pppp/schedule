import { Suspense } from "react";

import { InboxList } from "@/components/inbox-list";
import { Loading } from "@/components/loading";
import { Page, RootHeader } from "@/components/page-header";
import { currentShanghaiYmd } from "@/lib/time";
import { requireUser } from "@/server/guard";
import { getInbox } from "@/server/queries";

export const metadata = { title: "收件箱" };

export default function InboxPage() {
  return (
    <Suspense fallback={<Loading />}>
      <InboxContent />
    </Suspense>
  );
}

async function InboxContent() {
  const user = await requireUser();
  const data = await getInbox(user.id);

  return (
    <main id="main">
      <RootHeader title="收件箱" />
      <Page>
        <InboxList
          received={data.received}
          sent={data.sent}
          waiting={data.waiting}
          viewerId={user.id}
          today={currentShanghaiYmd()}
        />
      </Page>
    </main>
  );
}
