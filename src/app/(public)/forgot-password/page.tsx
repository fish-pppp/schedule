import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth-shell";
import { ForgotPasswordForm } from "@/components/forgot-password-form";
import { Loading } from "@/components/loading";
import { getSession } from "@/server/session";

export const metadata = { title: "找回密码" };

export default function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <ForgotContent searchParams={searchParams} />
    </Suspense>
  );
}

function initialEmail(value: string | undefined): string {
  const email = value?.trim() ?? "";
  if (!email || email.length > 200 || /[\s<>]/.test(email)) return "";
  return email;
}

async function ForgotContent({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const params = await searchParams;
  const session = await getSession();
  if (session) redirect("/");

  return (
    <AuthShell title="找回密码" lede="输入邮箱，我们会发 6 位验证码。用验证码就能设新密码。">
      <ForgotPasswordForm initialEmail={initialEmail(params.email)} />
    </AuthShell>
  );
}
