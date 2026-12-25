import Link from "next/link";

import { buttonClass } from "@/lib/ui";

export function EmptyState({
  title,
  body,
  href,
  action,
}: {
  title: string;
  body: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <svg width="104" height="84" viewBox="0 0 104 84" aria-hidden="true">
        <rect x="6" y="14" width="54" height="58" rx="14" fill="var(--color-fill-strong)" />
        <rect x="40" y="6" width="58" height="62" rx="15" fill="var(--color-brand)" />
        <path d="M55 32v5M83 32v5" stroke="var(--color-ink)" strokeWidth="5" strokeLinecap="round" />
        <path d="M60 48c5 5 13 5 18 0" fill="none" stroke="var(--color-ink)" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <p className="mt-5 text-[19px] font-bold">{title}</p>
      <p className="mt-1.5 max-w-[17rem] text-[15px] leading-relaxed text-muted">{body}</p>
      {href && action ? (
        <Link href={href} className={`${buttonClass} mt-6`}>
          {action}
        </Link>
      ) : null}
    </div>
  );
}
