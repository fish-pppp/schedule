"use client";

import { useActionState, useState } from "react";

import { useCloseWhenSaved } from "@/components/sheet";
import { FormError } from "@/components/submit-button";
import { TimeFields } from "@/components/time-fields";
import { isBackwards, type TimeRange } from "@/lib/time-range";
import { buttonClass } from "@/lib/ui";
import { reviseOutingTime, type ActionState } from "@/server/outing-actions";

const initialState: ActionState = {};

export function ReviseTimeForm({ outingId, range, today }: { outingId: string; range: TimeRange; today: string }) {
  const [state, action, pending] = useActionState(reviseOutingTime, initialState);
  useCloseWhenSaved(pending, state.error);
  const [time, setTime] = useState(range);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="outingId" value={outingId} />
      <TimeFields value={time} onChange={setTime} today={today} />
      <p className="text-[14px] leading-relaxed text-muted">改完算你同意新时间，其他人会重新收到邀请。</p>
      <FormError message={state.error} />
      <button className={`${buttonClass} w-full`} type="submit" disabled={pending || isBackwards(time)}>
        {pending ? "发送中…" : "用这个时间再约"}
      </button>
    </form>
  );
}
