import { Suspense } from "react";

import { BlockForm } from "@/components/block-form";
import { Loading } from "@/components/loading";
import { MissingPage } from "@/components/missing-page";
import { Page, SubHeader } from "@/components/page-header";
import { SubmitButton } from "@/components/submit-button";
import { rangeFrom } from "@/lib/time-range";
import { currentShanghaiYmd } from "@/lib/time";
import { deleteBlock } from "@/server/block-actions";
import { requireUser } from "@/server/guard";
import { getOwnBlocks } from "@/server/queries";

export const metadata = { title: "修改没空的时间" };

export default function EditBlockPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <EditBlockContent params={params} />
    </Suspense>
  );
}

async function EditBlockContent({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const block = (await getOwnBlocks(user.id)).find((item) => item.id === id);

  if (!block) {
    return <MissingPage title="找不到这段时间" body="它可能已经被删掉了。" back="/blocks" />;
  }

  return (
    <main id="main">
      <SubHeader
        title="修改"
        back="/blocks"
        action={
          <form action={deleteBlock}>
            <input type="hidden" name="id" value={block.id} />
            <input type="hidden" name="returnTo" value="/blocks" />
            <SubmitButton className="press h-11 px-2 text-[16px] font-medium text-danger" confirm={`删除「${block.title}」？`}>
              删除
            </SubmitButton>
          </form>
        }
      />
      <Page className="pt-3">
        <BlockForm
          key={`${block.title}${block.startAt.getTime()}${block.endAt.getTime()}${block.hideTitle}`}
          block={{ id: block.id, title: block.title, hideTitle: block.hideTitle }}
          range={rangeFrom(block.startAt, block.endAt)}
          today={currentShanghaiYmd()}
          returnTo="/blocks"
        />
      </Page>
    </main>
  );
}
