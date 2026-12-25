import { Suspense } from "react";
import { redirect } from "next/navigation";

import { Loading } from "@/components/loading";
import { TabBar } from "@/components/tab-bar";
import { countOpenInvites } from "@/server/queries";
import { getSession } from "@/server/session";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <AuthedShell>{children}</AuthedShell>
    </Suspense>
  );
}

async function AuthedShell({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <>
      <div className="pb-[calc(var(--tab-bar)+2rem)]">{children}</div>
      <TabBar invites={await countOpenInvites(session.user.id)} />
    </>
  );
}
