import Link from "next/link";

export function AuthShell({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: string;
  children: React.ReactNode;
}) {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <div className="surface px-5 py-6">
        <Link href="/" className="text-[13px] font-semibold text-accent">
          搭子日程
        </Link>
        <h1 className="mt-2 text-[26px] leading-tight font-semibold tracking-tight">{title}</h1>
        {lede ? <p className="mt-2 text-[15px] leading-6 text-muted">{lede}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
