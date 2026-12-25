"use client";

import { useRouter } from "next/navigation";
import { Fragment, type ReactNode } from "react";

/** Starts its form empty on each new visit, while the browser's back button still restores a draft. */
export function Fresh({ children }: { children: ReactNode }) {
  const { bfcacheId } = useRouter();
  return <Fragment key={bfcacheId}>{children}</Fragment>;
}
