"use client";

import { useState } from "react";

import { Icon } from "@/components/icons";

/** Opens the phone's share sheet with the join link, or copies it where there is none. */
export function InviteButton({ path, groupName, className }: { path: string; groupName: string; className: string }) {
  const [copied, setCopied] = useState(false);

  async function invite() {
    const url = `${window.location.origin}${path}`;
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: "搭子日程", text: `来「${groupName}」一起约`, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("长按复制邀请链接", url);
    }
  }

  return (
    <button type="button" className={className} onClick={() => void invite()}>
      <Icon name={copied ? "check" : "share"} size={19} />
      <span aria-live="polite">{copied ? "链接已复制" : "邀请搭子"}</span>
    </button>
  );
}
