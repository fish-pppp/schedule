import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import { Icon } from "@/components/icons";
import { Loading } from "@/components/loading";
import { Page, SubHeader } from "@/components/page-header";
import { formatRange } from "@/lib/time";
import { requireUser } from "@/server/guard";
import { getOwnBlocks } from "@/server/queries";

export const metadata = { title: "我没空的时间" };

export default function BlocksPage() {
  return (
    <Suspense fallback={<Loading />}>
      <BlocksContent />
    </Suspense>
  );
}

async function BlocksContent() {
  const user = await requireUser();
  const now = new Date();
  const blocks = await getOwnBlocks(user.id);
  const coming = blocks.filter((block) => block.endAt > now);
  const past = blocks.filter((block) => block.endAt <= now).reverse();

  return (
    <main id="main">
      <SubHeader
        title="我没空的时间"
        back="/account"
        action={
          <Link href="/blocks/new" aria-label="添加" className="press grid size-11 place-items-center rounded-full">
            <Icon name="plus" />
          </Link>
        }
      />
      <Page className="pt-3">
        {coming.length === 0 ? (
          <EmptyState
            title="接下来都有空"
            body="有加班、出差就记一下，搭子就不会约在那会儿。"
            href="/blocks/new"
            action="记一段"
          />
        ) : (
          <BlockRows blocks={coming} />
        )}
        {past.length > 0 ? (
          <details className="mt-6">
            <summary className="flex h-11 cursor-pointer items-center gap-1 text-[15px] font-medium text-muted">
              已经过去的 {past.length} 段
              <Icon name="down" size={18} className="turn transition-transform" />
            </summary>
            <div className="mt-2">
              <BlockRows blocks={past} />
            </div>
          </details>
        ) : null}
      </Page>
    </main>
  );
}

function BlockRows({ blocks }: { blocks: Awaited<ReturnType<typeof getOwnBlocks>> }) {
  return (
    <ul className="rows">
      {blocks.map((block) => (
        <li key={block.id}>
          <Link href={`/blocks/${block.id}`} className="row press">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[17px] font-medium">{block.title}</span>
              <span className="font-num block truncate text-[15px] text-muted">{formatRange(block.startAt, block.endAt)}</span>
            </span>
            {block.hideTitle ? <span className="shrink-0 rounded-full bg-paper px-2.5 py-1 text-[13px]">别人只见忙碌</span> : null}
            <Icon name="next" size={18} className="text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
