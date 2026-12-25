import Link from "next/link";

import { Icon } from "@/components/icons";
import { addMonths, formatMonthTitle } from "@/lib/time";

const arrow = "press grid size-11 place-items-center rounded-full";

/** Month title with arrows. 回本月 shows only when another month is open. */
export function MonthNav({ month, current, href }: { month: string; current: string; href: (month: string) => string }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="font-num text-[24px] font-semibold">{formatMonthTitle(month)}</h2>
      <div className="-mr-2.5 flex items-center">
        {month === current ? null : (
          <Link href={href(current)} scroll={false} className="press grid h-11 place-items-center px-2 text-[15px] font-medium">
            回本月
          </Link>
        )}
        <Link href={href(addMonths(month, -1))} scroll={false} aria-label="上个月" className={arrow}>
          <Icon name="back" size={22} />
        </Link>
        <Link href={href(addMonths(month, 1))} scroll={false} aria-label="下个月" className={arrow}>
          <Icon name="next" size={22} />
        </Link>
      </div>
    </div>
  );
}
