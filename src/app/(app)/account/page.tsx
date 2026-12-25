import Link from "next/link";
import { Suspense } from "react";

import { DisplayNameForm } from "@/components/display-name-form";
import { Icon } from "@/components/icons";
import { Loading } from "@/components/loading";
import { Page, RootHeader } from "@/components/page-header";
import { SignOutButton } from "@/components/sign-out-button";
import { requireUser } from "@/server/guard";

export const metadata = { title: "我的" };

export default function AccountPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AccountContent />
    </Suspense>
  );
}

async function AccountContent() {
  const user = await requireUser();

  return (
    <main id="main">
      <RootHeader title={user.name} note={user.email} />
      <Page className="space-y-8 pt-6">
        <Link href="/blocks" className="rows row press">
          <Icon name="clock" />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-medium">我没空的时间</span>
            <span className="block text-[14px] text-muted">加班、出差这些只属于你的安排</span>
          </span>
          <Icon name="next" size={18} />
        </Link>
        <DisplayNameForm name={user.name} />
        <SignOutButton />
      </Page>
    </main>
  );
}
