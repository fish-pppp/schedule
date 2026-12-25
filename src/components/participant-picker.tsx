"use client";

import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";
import { memberColor } from "@/lib/colors";

const STATES = {
  busy: { label: "有安排", className: "bg-[#fdecea] text-danger" },
  maybe: { label: "可能有空", className: "bg-fill-strong text-ink" },
  free: { label: "有空", className: "bg-brand-soft text-ink" },
} as const;

export function ParticipantPicker({
  people,
  selected,
  viewerId,
  onChange,
}: {
  people: { userId: string; name: string; state?: keyof typeof STATES }[];
  selected: readonly string[];
  viewerId: string;
  onChange: (selected: string[]) => void;
}) {
  const everyone = selected.length === people.length;

  return (
    <fieldset>
      <div className="mb-1 flex items-center justify-between">
        <legend className="contents">
          <span className="text-[14px] font-medium">
            和谁 <span className="font-num text-muted">{selected.length}/{people.length}</span>
          </span>
        </legend>
        {people.length > 1 ? (
          <button
            type="button"
            className="press -mr-2 h-10 px-2 text-[15px] font-medium underline decoration-brand decoration-2 underline-offset-4"
            onClick={() => onChange(everyone ? [viewerId] : people.map((person) => person.userId))}
          >
            {everyone ? "只留我" : "全选"}
          </button>
        ) : null}
      </div>
      <ul className="rows">
        {people.map((person, index) => {
          const checked = selected.includes(person.userId);
          const state = person.state ? STATES[person.state] : null;
          return (
            <li key={person.userId}>
              <label className="row has-focus-visible:outline-2 has-focus-visible:-outline-offset-2">
                <input
                  type="checkbox"
                  name="participant"
                  value={person.userId}
                  checked={checked}
                  onChange={() =>
                    onChange(checked ? selected.filter((id) => id !== person.userId) : [...selected, person.userId])
                  }
                  className="sr-only"
                />
                <Avatar name={person.name} color={memberColor(index)} className={checked ? "" : "opacity-40"} />
                <span className={`min-w-0 flex-1 truncate text-[16px] ${checked ? "font-medium" : "text-muted"}`}>
                  {person.name}
                  {person.userId === viewerId ? "（我）" : ""}
                </span>
                {state ? (
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[13px] font-medium ${state.className}`}>{state.label}</span>
                ) : null}
                <span
                  aria-hidden="true"
                  className={`grid size-6 shrink-0 place-items-center rounded-full ${
                    checked ? "bg-ink text-white" : "shadow-[inset_0_0_0_2px_var(--color-faint)]"
                  }`}
                >
                  {checked ? <Icon name="check" size={16} /> : null}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
