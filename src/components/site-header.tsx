import Link from "next/link";

export function SiteHeader({ name }: { name: string }) {
  const initial = name.trim().slice(0, 1) || "我";

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper/92 backdrop-blur-xl">
      <div className="mx-auto flex h-12 max-w-lg items-center justify-between px-4">
        <Link href="/" className="text-[16px] font-semibold tracking-tight">
          搭子日程
        </Link>
        <Link
          href="/account"
          aria-label={`账号，${name}`}
          className="grid size-9 place-items-center rounded-full bg-soft text-[15px] font-semibold text-accent"
        >
          {initial}
        </Link>
      </div>
    </header>
  );
}
