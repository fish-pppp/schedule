"use client";

import { useActionState, useState } from "react";

import { ActionBar } from "@/components/page-header";
import { FormError } from "@/components/submit-button";
import { TimeFields } from "@/components/time-fields";
import { isBackwards, type TimeRange } from "@/lib/time-range";
import { buttonClass, inputClass, labelClass } from "@/lib/ui";
import { createBlock, updateBlock, type ActionState } from "@/server/block-actions";

const initialState: ActionState = {};

/** Adds a busy stretch, or edits one when `block` is given. */
export function BlockForm({
  block,
  range,
  today,
  returnTo,
}: {
  block?: { id: string; title: string; hideTitle: boolean };
  range: TimeRange;
  today: string;
  returnTo: string;
}) {
  const [state, action, pending] = useActionState(block ? updateBlock : createBlock, initialState);
  const [title, setTitle] = useState(block?.title ?? "");
  const [hideTitle, setHideTitle] = useState(block?.hideTitle ?? false);
  const [time, setTime] = useState(range);

  return (
    <form action={action} className="space-y-6">
      {block ? <input type="hidden" name="id" value={block.id} /> : null}
      <input type="hidden" name="returnTo" value={returnTo} />
      <label className="block">
        <span className={labelClass}>什么事</span>
        <input
          className={inputClass}
          name="title"
          required
          maxLength={80}
          placeholder="加班、回老家、看牙医"
          autoComplete="off"
          enterKeyHint="done"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <div>
        <p className={labelClass}>什么时候</p>
        <TimeFields value={time} onChange={setTime} today={block ? undefined : today} />
      </div>
      <label className="rows row justify-between">
        <span>
          <span className="block text-[16px]">不让别人看到是什么事</span>
          <span className="mt-0.5 block text-[14px] text-muted">搭子只会看到你忙碌</span>
        </span>
        <input
          type="checkbox"
          role="switch"
          name="hideTitle"
          className="switch"
          checked={hideTitle}
          onChange={(event) => setHideTitle(event.target.checked)}
        />
      </label>
      <FormError message={state.error} />
      <ActionBar>
        <button className={`${buttonClass} w-full`} type="submit" disabled={pending || isBackwards(time)}>
          {pending ? "保存中…" : block ? "保存" : "记下来"}
        </button>
      </ActionBar>
    </form>
  );
}
