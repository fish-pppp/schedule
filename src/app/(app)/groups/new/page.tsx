import { Suspense } from "react";

import { Fresh } from "@/components/fresh";
import { GroupForm } from "@/components/group-form";
import { Loading } from "@/components/loading";
import { Page, SubHeader } from "@/components/page-header";
import { requireUser } from "@/server/guard";

export const metadata = { title: "新建搭子组" };

export default function NewGroupPage() {
  return (
    <Suspense fallback={<Loading />}>
      <NewGroupContent />
    </Suspense>
  );
}

async function NewGroupContent() {
  await requireUser();

  return (
    <main id="main">
      <SubHeader title="新建搭子组" back="/groups" />
      <Page className="pt-3">
        <Fresh>
          <GroupForm />
        </Fresh>
      </Page>
    </main>
  );
}
