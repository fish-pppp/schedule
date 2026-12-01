import Link from "next/link";
import { Suspense } from "react";

import { EditBlockForm } from "@/components/edit-block-form";
import { Loading } from "@/components/loading";
import { addDays, formatClock, isWholeDays, shanghaiYmd } from "@/lib/time";
import { deleteBlock } from "@/server/block-actions";
import { requireUser } from "@/server/guard";
import { getOwnBlocks } from "@/server/queries";

export const metadata = { title: "修改占用" };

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
  const blocks = await getOwnBlocks(user.id);
  const block = blocks.find((item) => item.id === id);

  if (!block) {
    return (
      <main id="main" className="mx-auto max-w-lg space-y-3">
        <h1 className="page-title">找不到这段占用</h1>
        <Link href="/blocks" className="back-link">
          回到占用
        </Link>
      </main>
    );
  }

  const whole = isWholeDays(block.startAt, block.endAt);

  return (
    <main id="main" className="mx-auto max-w-lg">
      <Link href="/blocks" className="back-link">
        ‹ 占用
      </Link>
      <h1 className="page-title mt-1 truncate">{block.title}</h1>
      <div className="inset-group mt-5 px-4 py-4">
        <EditBlockForm
          id={block.id}
          title={block.title}
          startDate={shanghaiYmd(block.startAt)}
          startTime={formatClock(block.startAt)}
          endDate={whole ? addDays(shanghaiYmd(block.endAt), -1) : shanghaiYmd(block.endAt)}
          endTime={formatClock(block.endAt)}
          wholeDays={whole}
          hideTitle={block.hideTitle}
          returnTo="/blocks"
        />
      </div>
      <form action={deleteBlock} className="inset-group mt-8">
        <input type="hidden" name="id" value={block.id} />
        <input type="hidden" name="returnTo" value="/blocks" />
        <button type="submit" className="h-12 w-full text-[16px] font-medium text-danger">
          删除
        </button>
      </form>
    </main>
  );
}
