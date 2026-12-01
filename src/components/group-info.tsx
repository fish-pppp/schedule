import Link from "next/link";

import { CopyLink } from "@/components/copy-link";
import { LeaveGroupButton } from "@/components/leave-group-button";
import { RenameGroup } from "@/components/rename-group";
import { quietButtonClass } from "@/lib/ui";

export function GroupInfo({
  groupId,
  name,
  color,
  inviteCode,
  blocksHref,
  sole,
}: {
  groupId: string;
  name: string;
  color: string;
  inviteCode: string;
  blocksHref: string;
  sole: boolean;
}) {
  return (
    <header className="space-y-2">
      <h1 className="min-w-0">
        <RenameGroup groupId={groupId} name={name} color={color} />
      </h1>
      <div className="flex items-center gap-1">
        <Link href={blocksHref} className={quietButtonClass}>
          添加占用
        </Link>
        <CopyLink path={`/join/${inviteCode}`} />
        <span className="ml-auto">
          <LeaveGroupButton groupId={groupId} name={name} sole={sole} />
        </span>
      </div>
    </header>
  );
}