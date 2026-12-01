import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { Loading } from "@/components/loading";
import { safeNext } from "@/lib/paths";
import { getSession } from "@/server/session";

export const metadata = { title: "注册" };

export default function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <RegisterContent searchParams={searchParams} />
    </Suspense>
  );
}

async function RegisterContent({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  const nextPath = safeNext(params.next);
  const session = await getSession();
  if (session) redirect(nextPath);

  return (
    <AuthShell title="注册">
      <AuthForm mode="register" nextPath={nextPath} />
    </AuthShell>
  );
}
