import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/components/icons";
import { ThemeColor } from "@/components/theme-color";

/** Yellow band that opens each of the main tabs. */
export function RootHeader({ title, note, action }: { title: string; note?: ReactNode; action?: ReactNode }) {
  return (
    <header className="bg-brand pt-[env(safe-area-inset-top,0px)]">
      <ThemeColor color="#ffd42e" />
      <div className="mx-auto flex max-w-lg items-end justify-between gap-4 px-5 pt-6 pb-5">
        <div className="min-w-0">
          <h1 className="text-[30px] leading-tight font-bold">{title}</h1>
          {note ? <p className="mt-1 truncate text-[15px] text-ink/75">{note}</p> : null}
        </div>
        {action}
      </div>
    </header>
  );
}

/** Slim bar with a back button, for everything one level down. */
export function SubHeader({ title, back, action }: { title: string; back: string; action?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 bg-paper pt-[env(safe-area-inset-top,0px)]">
      <ThemeColor color="#ffffff" />
      <div className="mx-auto grid h-14 max-w-lg grid-cols-[2.75rem_minmax(0,1fr)_minmax(2.75rem,auto)] items-center gap-2 px-3">
        <Link href={back} aria-label="返回" className="press grid size-11 place-items-center rounded-full">
          <Icon name="back" />
        </Link>
        <h1 className="truncate text-center text-[17px] font-semibold">{title}</h1>
        <div className="justify-self-end">{action}</div>
      </div>
    </header>
  );
}

export function Page({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-lg px-5 ${className}`}>{children}</div>;
}

/** Holds a form's main button at the bottom edge, in place of the tab bar. */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 bg-paper pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-1px_0_var(--color-line)]">
      <div className="mx-auto max-w-lg px-5 py-3">{children}</div>
    </div>
  );
}
