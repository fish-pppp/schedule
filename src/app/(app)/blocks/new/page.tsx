import { Suspense } from "react";

import { BlockForm } from "@/components/block-form";
import { Fresh } from "@/components/fresh";
import { Loading } from "@/components/loading";
import { Page, SubHeader } from "@/components/page-header";
import { safeNext } from "@/lib/paths";
import { slotOn } from "@/lib/time-range";
import { currentShanghaiYmd, isYmd } from "@/lib/time";
import { requireUser } from "@/server/guard";

export const metadata = { title: "记一段没空的时间" };

type Search = Promise<{ returnTo?: string; date?: string }>;

export default function NewBlockPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Loading />}>
      <NewBlockContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NewBlockContent({ searchParams }: { searchParams: Search }) {
  await requireUser();
  const params = await searchParams;
  const returnTo = safeNext(params.returnTo ?? "/blocks");
  const today = currentShanghaiYmd();
  const date = params.date && isYmd(params.date) ? params.date : today;

  return (
    <main id="main">
      <SubHeader title="我没空" back={returnTo} />
      <Page className="pt-3">
        <Fresh>
          <BlockForm key={date} returnTo={returnTo} today={today} range={slotOn(date, "19:00")} />
        </Fresh>
      </Page>
    </main>
  );
}
