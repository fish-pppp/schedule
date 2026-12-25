"use client";

import { useState, type ReactNode } from "react";

import { Sheet } from "@/components/sheet";

/** A button that opens its children in a bottom sheet. */
export function SheetButton({
  children,
  className,
  title,
  button,
  label,
}: {
  children: ReactNode;
  className: string;
  title: string;
  button: ReactNode;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {button}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label={title}>
        {children}
      </Sheet>
    </>
  );
}
