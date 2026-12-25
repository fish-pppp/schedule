import { DateTile } from "@/components/date-tile";
import { EmptyState } from "@/components/empty-state";
import { ReviseTimeForm } from "@/components/revise-time-form";
import { SheetButton } from "@/components/sheet-button";
import { SubmitButton } from "@/components/submit-button";
import { rangeFrom } from "@/lib/time-range";
import { formatRange } from "@/lib/time";
import { buttonClass, secondaryButtonClass, sectionTitleClass } from "@/lib/ui";
import { acceptInvite, declineInvite, deleteOuting } from "@/server/outing-actions";
import type { InboxPlan } from "@/server/queries";

const STATUS: Record<string, string> = { going: "参加", maybe: "可能", no: "不去", invited: "待回复" };

const footButton = "press h-11 px-1 text-[15px] font-medium";

export function InboxList({
  received,
  sent,
  waiting,
  viewerId,
  today,
}: {
  received: InboxPlan[];
  sent: InboxPlan[];
  waiting: InboxPlan[];
  viewerId: string;
  today: string;
}) {
  const sections = [
    { key: "received", title: "等你回复", items: received },
    { key: "sent", title: "你发出的，等对方回复", items: sent },
    { key: "waiting", title: "你已答应，等其他人", items: waiting },
  ].filter((section) => section.items.length > 0);

  if (sections.length === 0) {
    return <EmptyState title="都处理完了" body="有人约你，或你约的人还没回，都会出现在这里。" href="/plan" action="约一下" />;
  }

  return (
    <div className="space-y-8 pt-6">
      {sections.map((section) => (
        <section key={section.key}>
          <h2 className={sectionTitleClass}>{section.title}</h2>
          <ul className="divide-y divide-line">
            {section.items.map((plan) => (
              <li key={plan.id} className="py-4">
                <Plan plan={plan} viewerId={viewerId} today={today} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Plan({ plan, viewerId, today }: { plan: InboxPlan; viewerId: string; today: string }) {
  const mine = plan.createdBy === viewerId;
  return (
    <>
      <div className="flex gap-4">
        <DateTile date={plan.startAt} color={plan.groupColor} />
        <div className="min-w-0 flex-1">
          <h3 className="text-[18px] leading-snug font-semibold break-words">{plan.title}</h3>
          <p className="font-num mt-0.5 text-[16px]">{formatRange(plan.startAt, plan.endAt)}</p>
          <p className="text-[15px] text-muted">
            {[mine ? null : `${plan.creatorName}约你`, plan.groupName, plan.place].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="大家的回复">
        {plan.people.map((person) => (
          <li
            key={person.userId}
            className={`rounded-full px-3 py-1 text-[14px] ${person.status === "invited" ? "text-muted shadow-[inset_0_0_0_1px_var(--color-faint)]" : "bg-fill"}`}
          >
            {person.userId === viewerId ? "我" : person.name} {STATUS[person.status] ?? person.status}
          </li>
        ))}
      </ul>
      {plan.myStatus === "invited" ? (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <form action={acceptInvite}>
            <input type="hidden" name="outingId" value={plan.id} />
            <SubmitButton className={`${buttonClass} w-full`}>参加</SubmitButton>
          </form>
          <form action={declineInvite}>
            <input type="hidden" name="outingId" value={plan.id} />
            <SubmitButton className={`${secondaryButtonClass} w-full`}>不去</SubmitButton>
          </form>
        </div>
      ) : null}
      <div className="mt-1 flex justify-between">
        <SheetButton title="换个时间" button="换个时间" label={`给${plan.title}换个时间`} className={footButton}>
          <ReviseTimeForm outingId={plan.id} range={rangeFrom(plan.startAt, plan.endAt)} today={today} />
        </SheetButton>
        {mine ? (
          <form action={deleteOuting}>
            <input type="hidden" name="outingId" value={plan.id} />
            <SubmitButton className={`${footButton} text-danger`} confirm={`撤回「${plan.title}」的邀请？`}>
              撤回
            </SubmitButton>
          </form>
        ) : null}
      </div>
    </>
  );
}
