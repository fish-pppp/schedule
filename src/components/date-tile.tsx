import { shanghaiYmd } from "@/lib/time";

/** Month over day on the group's colour. */
export function DateTile({ date, color }: { date: Date; color: string }) {
  const ymd = shanghaiYmd(date);
  return (
    <span
      aria-hidden="true"
      className="solid flex h-15 w-14 shrink-0 flex-col items-center justify-center rounded-2xl"
      style={{ ["--c" as string]: color }}
    >
      <span className="text-[13px] leading-4">{Number(ymd.slice(5, 7))}月</span>
      <span className="font-num text-[25px] leading-7 font-semibold">{Number(ymd.slice(8, 10))}</span>
    </span>
  );
}
