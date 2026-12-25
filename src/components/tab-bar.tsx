"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { Icon, type IconName } from "@/components/icons";

const TABS: { href: string; label: string; icon: IconName; match: (path: string) => boolean }[] = [
  { href: "/", label: "日程", icon: "calendar", match: (path) => path === "/" },
  { href: "/groups", label: "搭子组", icon: "people", match: (path) => path.startsWith("/groups") },
  { href: "/plan", label: "约一下", icon: "plus", match: (path) => path.startsWith("/plan") },
  { href: "/inbox", label: "收件箱", icon: "inbox", match: (path) => path.startsWith("/inbox") },
  { href: "/account", label: "我的", icon: "user", match: (path) => path.startsWith("/account") || path.startsWith("/blocks") },
];

/** Form pages put their own button at the bottom edge instead. */
function isForm(path: string, params: { has: (name: string) => boolean }): boolean {
  if (path === "/plan") return params.has("group") || params.has("with");
  return path === "/groups/new" || path.startsWith("/blocks/") || path.endsWith("/outings/new");
}

export function TabBar({ invites }: { invites: number }) {
  const pathname = usePathname();
  const params = useSearchParams();
  if (isForm(pathname, params)) return null;

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 bg-paper pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-1px_0_var(--color-line)]"
      aria-label="主导航"
    >
      <ul className="mx-auto grid h-15 max-w-lg grid-cols-5">
        {TABS.map((tab) => {
          const active = tab.match(pathname);
          const main = tab.href === "/plan";
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                aria-label={tab.href === "/inbox" && invites > 0 ? `收件箱，${invites} 个邀请待回复` : tab.label}
                className={`relative flex h-full flex-col items-center justify-center gap-0.5 text-[11px] ${
                  active ? "font-semibold text-ink" : "font-medium text-muted"
                }`}
              >
                {main ? (
                  <span className="press grid size-12 place-items-center rounded-full bg-brand text-ink">
                    <Icon name="plus" size={26} />
                  </span>
                ) : (
                  <>
                    <Icon name={tab.icon} size={25} />
                    <span>{tab.label}</span>
                  </>
                )}
                {tab.href === "/inbox" && invites > 0 ? (
                  <span className="font-num absolute top-1.5 left-1/2 ml-1.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-danger px-1 text-[12px] font-semibold text-white">
                    {invites > 9 ? "9+" : invites}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
