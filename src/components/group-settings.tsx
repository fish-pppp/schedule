"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Icon } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { FormError, SubmitButton } from "@/components/submit-button";
import { buttonClass, inputClass, labelClass } from "@/lib/ui";
import { leaveGroup, renameGroup } from "@/server/group-actions";

export function GroupSettings({
  groupId,
  name,
  blocksHref,
  sole,
}: {
  groupId: string;
  name: string;
  blocksHref: string;
  sole: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await renameGroup({}, new FormData(event.currentTarget));
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-label="组设置"
        className="press grid size-11 place-items-center rounded-full"
      >
        <Icon name="more" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label="组设置">
        <form onSubmit={onSubmit}>
          <input type="hidden" name="groupId" value={groupId} />
          <label className={labelClass} htmlFor="group-name">
            组名
          </label>
          <div className="flex gap-2">
            <input id="group-name" className={inputClass} name="name" defaultValue={name} required maxLength={40} autoComplete="off" />
            <button className={`${buttonClass} h-13 shrink-0`} type="submit" disabled={pending}>
              {pending ? "保存中…" : "保存"}
            </button>
          </div>
          <div className="mt-3">
            <FormError message={error} />
          </div>
        </form>
        <div className="rows mt-3">
          <Link href={blocksHref} className="row text-[16px]">
            <Icon name="clock" size={22} />
            记一段我没空的时间
          </Link>
          <form action={leaveGroup}>
            <input type="hidden" name="groupId" value={groupId} />
            <SubmitButton
              className="row text-[16px] text-danger"
              confirm={
                sole
                  ? `退出后「${name}」会被解散，组里的行程也会一起删掉。`
                  : `退出「${name}」后，你不再看到这个组，你在组里的参加状态也会取消。`
              }
            >
              <Icon name="leave" size={22} />
              {sole ? "退出并解散这个组" : "退出这个组"}
            </SubmitButton>
          </form>
        </div>
      </Sheet>
    </>
  );
}
