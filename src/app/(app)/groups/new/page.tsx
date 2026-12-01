import Link from "next/link";
import { Suspense } from "react";

import { GroupForm } from "@/components/group-form";
import { Loading } from "@/components/loading";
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
    <main id="main" className="mx-auto max-w-lg">
      <Link href="/groups" className="back-link">
        ‹ 搭子组
      </Link>
      <h1 className="page-title mt-1">新建搭子组</h1>
      <div className="inset-group mt-5 px-4 py-4">
        <GroupForm />
      </div>
    </main>
  );
}
