"use client";

import { useActionState, useState } from "react";

import { useCloseWhenSaved } from "@/components/sheet";
import { FormError } from "@/components/submit-button";
import { TimeFields } from "@/components/time-fields";
import { isBackwards, type TimeRange } from "@/lib/time-range";
import { buttonClass, inputClass, labelClass } from "@/lib/ui";
import { updateOuting, type ActionState } from "@/server/outing-actions";

const initialState: ActionState = {};

export function EditOutingForm({
  outingId,
  returnTo,
  title,
  place,
  range,
}: {
  outingId: string;
  returnTo: string;
  title: string;
  place: string;
  range: TimeRange;
}) {
  const [state, action, pending] = useActionState(updateOuting, initialState);
  useCloseWhenSaved(pending, state.error);
  const [name, setName] = useState(title);
  const [where, setWhere] = useState(place);
  const [time, setTime] = useState(range);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="outingId" value={outingId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <label className="block">
        <span className={labelClass}>约什么</span>
        <input
          className={inputClass}
          name="title"
          required
          maxLength={80}
          autoComplete="off"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <TimeFields value={time} onChange={setTime} />
      <label className="block">
        <span className={labelClass}>在哪儿</span>
        <input
          className={inputClass}
          name="place"
          maxLength={120}
          autoComplete="off"
          placeholder="可以先空着"
          value={where}
          onChange={(event) => setWhere(event.target.value)}
        />
      </label>
      <FormError message={state.error} />
      <button className={`${buttonClass} w-full`} type="submit" disabled={pending || isBackwards(time)}>
        {pending ? "保存中…" : "保存"}
      </button>
    </form>
  );
}
