import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { Loading } from "@/components/loading";
import { safeNext } from "@/lib/paths";
import { getSession } from "@/server/session";

export const metadata = { title: "登录" };

export default function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  const nextPath = safeNext(params.next);
  const session = await getSession();
  if (session) redirect(nextPath);

  return (
    <AuthShell title="登录">
      <AuthForm mode="login" nextPath={nextPath} />
    </AuthShell>
  );
}
