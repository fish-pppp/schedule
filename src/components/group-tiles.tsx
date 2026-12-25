import Link from "next/link";

type Friend = { userId: string; name: string; groupIds: readonly string[] };

/** Groups as blocks of their own colour, with who is in them. */
export function GroupTiles({
  groups,
  friends,
  href,
}: {
  groups: { id: string; name: string; color: string }[];
  friends: Friend[];
  href: (groupId: string) => string;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3">
      {groups.map((group) => {
        const others = friends.filter((friend) => friend.groupIds.includes(group.id));
        return (
          <li key={group.id} className="odd:last:col-span-2">
            <Link
              href={href(group.id)}
              className="solid press flex h-full min-h-34 flex-col justify-between gap-5 rounded-3xl p-4"
              style={{ ["--c" as string]: group.color }}
            >
              <span className="line-clamp-2 text-[20px] leading-snug font-bold break-words">{group.name}</span>
              <span>
                <span className="block text-[14px] font-medium">{others.length + 1} 人</span>
                <span className="block truncate text-[14px] text-white/90">
                  {others.length === 0 ? "只有你，去邀请朋友" : others.map((friend) => friend.name).join("、")}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
