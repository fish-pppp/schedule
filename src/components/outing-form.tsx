"use client";

import { useActionState, useEffect, useState } from "react";

import { ActionBar } from "@/components/page-header";
import { ParticipantPicker } from "@/components/participant-picker";
import { FormError } from "@/components/submit-button";
import { TimeFields } from "@/components/time-fields";
import { isBackwards, submittedRange, type TimeRange } from "@/lib/time-range";
import { buttonClass, chipClass, inputClass, labelClass } from "@/lib/ui";
import { checkAvailability, createOuting, type ActionState, type AvailabilityPreview } from "@/server/outing-actions";

const initialState: ActionState = {};
const IDEAS = ["吃饭", "打球", "喝咖啡", "看电影", "唱歌", "徒步"];

export function OutingForm({
  groupId,
  range,
  today,
  viewerId,
  members,
  initialSelected,
}: {
  groupId: string;
  range: TimeRange;
  today: string;
  viewerId: string;
  members: { userId: string; name: string }[];
  initialSelected?: string[];
}) {
  const [state, action, pending] = useActionState(createOuting, initialState);
  const [title, setTitle] = useState("");
  const [place, setPlace] = useState("");
  const [time, setTime] = useState(range);
  const [selected, setSelected] = useState<string[]>(
    initialSelected && initialSelected.length > 0 ? [...new Set(initialSelected)] : [viewerId],
  );
  const [preview, setPreview] = useState<AvailabilityPreview | null>(null);
  const backwards = isBackwards(time);
  const { startDate, startTime, endDate, endTime } = submittedRange(time);

  useEffect(() => {
    if (backwards) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void checkAvailability(groupId, startDate, startTime, endDate, endTime).then((result) => {
        if (!cancelled) setPreview(result);
      });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [groupId, startDate, startTime, endDate, endTime, backwards]);

  const states = new Map(
    preview && !("error" in preview) ? preview.people.map((person) => [person.userId, person.state]) : [],
  );
  const asksOthers = selected.some((userId) => userId !== viewerId);

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="month" value={startDate.slice(0, 7)} />
      <div>
        <label className="block">
          <span className={labelClass}>约什么</span>
          <input
            className={inputClass}
            name="title"
            required
            maxLength={80}
            placeholder="给这次约起个名字"
            autoComplete="off"
            enterKeyHint="done"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <div className="no-scrollbar -mx-5 mt-2.5 flex gap-2 overflow-x-auto px-5" role="group" aria-label="常约的事">
          {IDEAS.map((idea) => (
            <button
              key={idea}
              type="button"
              aria-pressed={title === idea}
              onClick={() => setTitle(idea)}
              className={`${chipClass} ${title === idea ? "bg-brand" : "bg-fill"}`}
            >
              {idea}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className={labelClass}>什么时候</p>
        <TimeFields value={time} onChange={setTime} today={today} />
      </div>
      <ParticipantPicker
        people={members.map((member) => ({ ...member, state: states.get(member.userId) }))}
        selected={selected}
        viewerId={viewerId}
        onChange={setSelected}
      />
      <label className="block">
        <span className={labelClass}>在哪儿</span>
        <input
          className={inputClass}
          name="place"
          maxLength={120}
          placeholder="可以先空着"
          autoComplete="off"
          enterKeyHint="done"
          value={place}
          onChange={(event) => setPlace(event.target.value)}
        />
      </label>
      <p className="text-[14px] leading-relaxed text-muted">
        {asksOthers ? "对方在收件箱里都回复之后，这次约才会上日历。" : "只约自己，会直接记到日历上。"}时间按北京时间。
      </p>
      <FormError message={state.error ?? (preview && "error" in preview ? preview.error : null)} />
      <ActionBar>
        <button className={`${buttonClass} w-full`} type="submit" disabled={pending || backwards || selected.length === 0}>
          {pending ? "发送中…" : selected.length === 0 ? "先选一起去的人" : asksOthers ? "发出邀请" : "记到日历"}
        </button>
      </ActionBar>
    </form>
  );
}
