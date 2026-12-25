import Link from "next/link";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth-shell";
import { JoinForm } from "@/components/join-form";
import { buttonClass, secondaryButtonClass } from "@/lib/ui";
import { findGroupByInvite } from "@/server/queries";
import { getSession } from "@/server/session";

export const metadata = { title: "加入搭子组" };

export default function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-brand" />}>
      <JoinContent params={params} />
    </Suspense>
  );
}

async function JoinContent({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const group = await findGroupByInvite(code);

  if (!group) {
    return (
      <AuthShell title="这个邀请链接失效了" note="请让朋友重新发一个链接。" art={false}>
        <Link href="/" className={`${secondaryButtonClass} w-full`}>
          去首页
        </Link>
      </AuthShell>
    );
  }

  const session = await getSession();
  const next = encodeURIComponent(`/join/${code}`);

  return (
    <AuthShell
      title={`朋友邀你加入「${group.name}」`}
      note="加入后，你们能看到彼此哪天有空，一起约行程。你在别的组约的事，在这里只显示忙碌。"
    >
      {session ? (
        <JoinForm code={code} />
      ) : (
        <div className="space-y-3">
          <Link className={`${buttonClass} w-full`} href={`/register?next=${next}`}>
            注册并加入
          </Link>
          <Link className={`${secondaryButtonClass} w-full`} href={`/login?next=${next}`}>
            已有账号，去登录
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
