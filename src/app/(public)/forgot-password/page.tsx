import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth-shell";
import { ForgotPasswordForm } from "@/components/forgot-password-form";
import { getSession } from "@/server/session";

export const metadata = { title: "找回密码" };

export default function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-brand" />}>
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
    <AuthShell title="找回密码" note="我们会往邮箱发 6 位验证码，用它设新密码。" art={false}>
      <ForgotPasswordForm initialEmail={initialEmail(params.email)} />
    </AuthShell>
  );
}
