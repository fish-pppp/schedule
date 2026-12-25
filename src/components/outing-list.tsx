import { DateTile } from "@/components/date-tile";
import { EditOutingForm } from "@/components/edit-outing-form";
import { EmptyState } from "@/components/empty-state";
import { SheetButton } from "@/components/sheet-button";
import { SubmitButton } from "@/components/submit-button";
import { rangeFrom } from "@/lib/time-range";
import { formatRange } from "@/lib/time";
import { deleteOuting, setRsvp } from "@/server/outing-actions";
import type { GroupPageOuting } from "@/server/queries";

const CHOICES = [
  ["going", "参加"],
  ["maybe", "可能"],
  ["no", "不去"],
] as const;

const footButton = "press h-11 px-1 text-[15px] font-medium";

export function OutingList({
  groupId,
  color,
  outings,
  members,
  viewerId,
  canModerate,
  returnTo,
}: {
  groupId: string;
  color: string;
  outings: GroupPageOuting[];
  members: { userId: string; name: string }[];
  viewerId: string;
  canModerate: boolean;
  returnTo: string;
}) {
  if (outings.length === 0) {
    return (
      <EmptyState
        title="还没有约好的行程"
        body="挑个大家都有空的时间，发个邀请。"
        href={`/groups/${groupId}/outings/new`}
        action="约一次"
      />
    );
  }

  return (
    <ul className="divide-y divide-line">
      {outings.map((plan) => {
        const mine = plan.responses.find((response) => response.userId === viewerId);
        const responded = new Set(plan.responses.map((response) => response.userId));
        const silent = members.filter((member) => !responded.has(member.userId)).map((member) => member.name);
        const canEdit = canModerate || plan.createdBy === viewerId;
        return (
          <li key={plan.id} className="py-5">
            <div className="flex gap-4">
              <DateTile date={plan.startAt} color={color} />
              <div className="min-w-0 flex-1">
                <h2 className="text-[18px] leading-snug font-semibold break-words">{plan.title}</h2>
                <p className="font-num mt-0.5 text-[16px]">{formatRange(plan.startAt, plan.endAt)}</p>
                {plan.place ? <p className="text-[15px] text-muted">{plan.place}</p> : null}
              </div>
            </div>
            <dl className="mt-3 space-y-1 text-[15px]">
              {CHOICES.map(([status, label]) => (
                <People
                  key={status}
                  label={label}
                  names={plan.responses.filter((response) => response.status === status).map((response) => response.name)}
                />
              ))}
              <People label="没约" names={silent} />
            </dl>
            <form action={setRsvp} className="mt-4">
              <input type="hidden" name="outingId" value={plan.id} />
              <div className="grid grid-cols-3 gap-1 rounded-full bg-fill p-1" role="group" aria-label={`你去不去${plan.title}`}>
                {CHOICES.map(([value, label]) => {
                  const on = mine?.status === value;
                  return (
                    <SubmitButton
                      key={value}
                      name="status"
                      value={value}
                      pressed={on}
                      className={`press h-10 rounded-full text-[15px] ${on ? "bg-ink font-semibold text-white" : "font-medium"}`}
                    >
                      {label}
                    </SubmitButton>
                  );
                })}
              </div>
            </form>
            {canEdit ? (
              <div className="mt-2 flex justify-between">
                <SheetButton title="修改行程" button="修改" label={`修改${plan.title}`} className={footButton}>
                  <EditOutingForm
                    outingId={plan.id}
                    returnTo={returnTo}
                    title={plan.title}
                    place={plan.place ?? ""}
                    range={rangeFrom(plan.startAt, plan.endAt)}
                  />
                </SheetButton>
                <form action={deleteOuting}>
                  <input type="hidden" name="outingId" value={plan.id} />
                  <SubmitButton className={`${footButton} text-danger`} confirm={`删除「${plan.title}」？大家的日历上都会没有它。`}>
                    删除
                  </SubmitButton>
                </form>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function People({ label, names }: { label: string; names: string[] }) {
  if (names.length === 0) return null;
  return (
    <div className="flex gap-3">
      <dt className="w-8 shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 flex-1">{names.join("、")}</dd>
    </div>
  );
}
