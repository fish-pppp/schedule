import type { ReactNode } from "react";

import { OverlapArt } from "@/components/overlap-art";

/** Signed-out pages: the product as a picture on yellow, the form on white below. */
export function AuthShell({ title, note, children, art = "h-52" }: { title: string; note?: string; children: ReactNode; art?: string | false }) {
  return (
    <main id="main" className="flex min-h-dvh flex-col bg-brand pt-[env(safe-area-inset-top,0px)]">
      <div className="mx-auto w-full max-w-md px-6 pt-6 pb-6">
        <p className="text-[17px] font-bold">搭子日程</p>
        {art ? <OverlapArt className={`mt-5 ${art}`} /> : null}
      </div>
      <div className="mx-auto w-full max-w-md flex-1 rounded-t-[1.75rem] bg-paper px-6 pt-7 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] sm:mb-10 sm:flex-none sm:rounded-[1.75rem]">
        <h1 className="text-[28px] leading-tight font-bold break-words">{title}</h1>
        {note ? <p className="mt-2 text-[15px] leading-relaxed text-muted">{note}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
