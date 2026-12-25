"use client";

import { formatDay } from "@/lib/time";
import { isBackwards, moveStart, quickDays, submittedRange, type TimeRange } from "@/lib/time-range";

/** All-day switch plus a start row and an end row. Moving the start carries the end along. */
export function TimeFields({
  value,
  onChange,
  today,
}: {
  value: TimeRange;
  onChange: (next: TimeRange) => void;
  /** Pass today to offer 今天, 明天 and the weekend above the rows. */
  today?: string;
}) {
  const sent = submittedRange(value);

  return (
    <div>
      {Object.entries(sent).map(([name, text]) => (
        <input key={name} type="hidden" name={name} value={text} />
      ))}
      {today ? (
        <div className="no-scrollbar -mx-5 mb-3 flex gap-2 overflow-x-auto px-5" role="group" aria-label="快选日期">
          {quickDays(today).map((day) => {
            const on = value.startDate === day.ymd;
            return (
              <button
                key={day.ymd}
                type="button"
                aria-pressed={on}
                onClick={() => onChange(moveStart(value, { startDate: day.ymd }))}
                className={`press h-11 flex-1 shrink-0 whitespace-nowrap rounded-2xl px-3 text-[15px] font-medium ${on ? "bg-brand" : "bg-fill"}`}
              >
                {day.label}
                <span className="font-num ml-1.5 opacity-65">{Number(day.ymd.slice(8, 10))}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      <div className="rows">
        <label className="row justify-between text-[16px]">
          全天
          <input
            type="checkbox"
            role="switch"
            className="switch"
            checked={value.whole}
            onChange={(event) => onChange({ ...value, whole: event.target.checked, endDate: value.endDate < value.startDate ? value.startDate : value.endDate })}
          />
        </label>
        <div className="row justify-between text-[16px]">
          <span className="shrink-0">开始</span>
          <span className="flex gap-2">
            <Pick
              type="date"
              label="开始日期"
              value={value.startDate}
              onChange={(startDate) => onChange(moveStart(value, { startDate }))}
            />
            {value.whole ? null : (
              <Pick
                type="time"
                label="开始时间"
                value={value.startTime}
                onChange={(startTime) => onChange(moveStart(value, { startTime }))}
              />
            )}
          </span>
        </div>
        <div className="row justify-between text-[16px]">
          <span className="shrink-0">结束</span>
          <span className="flex gap-2">
            <Pick
              type="date"
              label="结束日期"
              min={value.startDate}
              value={value.endDate}
              onChange={(endDate) => onChange({ ...value, endDate })}
            />
            {value.whole ? null : (
              <Pick type="time" label="结束时间" value={value.endTime} onChange={(endTime) => onChange({ ...value, endTime })} />
            )}
          </span>
        </div>
      </div>
      {isBackwards(value) ? (
        <p role="alert" className="mt-2 px-1 text-[14px] text-danger">
          结束要晚于开始
        </p>
      ) : null}
    </div>
  );
}

function Pick({
  type,
  label,
  value,
  min,
  onChange,
}: {
  type: "date" | "time";
  label: string;
  value: string;
  min?: string;
  onChange: (value: string) => void;
}) {
  return (
    <span className="pick font-num text-[17px]">
      <span aria-hidden="true">{type === "date" ? formatDay(value) : value}</span>
      <input
        type={type}
        aria-label={label}
        required
        value={value}
        min={min}
        onChange={(event) => {
          if (event.target.value) onChange(event.target.value);
        }}
        onClick={(event) => {
          // Phones open the picker on tap. A mouse needs to be told.
          if (!window.matchMedia("(pointer: fine)").matches) return;
          try {
            event.currentTarget.showPicker();
          } catch {
            // Typing into the focused field still works.
          }
        }}
      />
    </span>
  );
}
