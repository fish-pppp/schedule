import Link from "next/link";

import { HolidayNote } from "@/components/holiday-mark";
import { Icon } from "@/components/icons";
import { summarizeDay, type AgendaDay, type AgendaMineCard, type AgendaOtherLine } from "@/lib/agenda";
import { formatDay } from "@/lib/time";

const OPEN_LINES = 2;

/** Days down the page, each with its date on the left and what happens on the right. */
export function AgendaList({ days }: { days: AgendaDay[] }) {
  return (
    <div className="divide-y divide-line">
      {days.map((day) => (
        <section key={day.ymd} id={`day-${day.ymd}`} aria-labelledby={`title-${day.ymd}`} className="flex gap-4 py-4">
          <DayMark day={day} />
          <div className="min-w-0 flex-1">
            <DayEntries day={day} />
          </div>
        </section>
      ))}
    </div>
  );
}

function DayMark({ day }: { day: AgendaDay }) {
  const [date = "", weekday = ""] = formatDay(day.ymd).split(" ");
  const near = day.title === "今天" || day.title === "明天";
  return (
    <div className="w-12 shrink-0">
      <h2 id={`title-${day.ymd}`}>
        <span className="block text-[13px] font-medium text-muted">{near ? day.title : weekday}</span>
        <span className="font-num block text-[28px] leading-8 font-semibold" aria-hidden="true">
          {Number(day.ymd.slice(8, 10))}
        </span>
        <span className="sr-only">{date}</span>
      </h2>
      <HolidayNote ymd={day.ymd} />
    </div>
  );
}

export function DayEntries({ day }: { day: AgendaDay }) {
  const { mine, others } = summarizeDay(day);
  const planHref = `/plan?date=${day.ymd}`;

  if (mine.length === 0 && others.length === 0) {
    return (
      <Link href={planHref} className="press flex h-full min-h-12 items-center justify-between gap-3 text-[15px] text-muted">
        都没安排
        <span className="rounded-full bg-brand-soft px-3.5 py-1.5 font-medium text-ink">约一下</span>
      </Link>
    );
  }

  return (
    <div className="space-y-2">
      {mine.map((item) => (
        <MineCard key={item.key} item={item} />
      ))}
      {mine.length === 0 ? (
        <Link href={planHref} className="press flex min-h-11 items-center justify-between gap-3 text-[15px] text-muted">
          你有空
          <span className="rounded-full bg-brand-soft px-3.5 py-1.5 font-medium text-ink">约一下</span>
        </Link>
      ) : null}
      {others.length > 0 ? (
        <div className="pt-0.5">
          <ul>
            {others.slice(0, OPEN_LINES).map((item) => (
              <OtherLine key={item.key} item={item} />
            ))}
          </ul>
          {others.length > OPEN_LINES ? (
            <details>
              <summary className="flex h-10 cursor-pointer items-center gap-1 text-[14px] font-medium text-muted">
                还有 {others.length - OPEN_LINES} 条搭子的安排
                <Icon name="down" size={16} className="turn transition-transform" />
              </summary>
              <ul>
                {others.slice(OPEN_LINES).map((item) => (
                  <OtherLine key={item.key} item={item} />
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function MineCard({ item }: { item: AgendaMineCard }) {
  const block = item.kind === "block";
  return (
    <Link
      href={item.href}
      className={`press block rounded-2xl px-4 py-3 ${block ? "bg-fill" : "solid"}`}
      style={block ? undefined : { ["--c" as string]: item.color }}
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className="truncate text-[17px] font-semibold">{item.title}</span>
        <span className="font-num shrink-0 text-[17px] font-medium">{item.when}</span>
      </span>
      <span className={`mt-0.5 block truncate text-[14px] ${block ? "text-muted" : "text-white/90"}`}>
        {block ? "我没空" : [item.meta, item.place].filter(Boolean).join(" · ")}
      </span>
      {item.companions.length > 0 ? (
        <span className="mt-0.5 block truncate text-[14px] text-white/90">和 {item.companions.join("、")}</span>
      ) : null}
    </Link>
  );
}

function OtherLine({ item }: { item: AgendaOtherLine }) {
  const body = (
    <>
      <span className="max-w-[45%] shrink-0 truncate font-medium text-ink">{item.names.join("、")}</span>
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      <span className="font-num shrink-0 text-[15px]">{item.when}</span>
    </>
  );
  const className = "flex min-h-9 items-center gap-2 text-[14px] text-muted";
  return (
    <li>
      {item.href ? (
        <Link href={item.href} className={`press ${className}`}>
          {body}
        </Link>
      ) : (
        <div className={className}>{body}</div>
      )}
    </li>
  );
}
