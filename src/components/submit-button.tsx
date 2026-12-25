"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** Submits the form around it. Asks first when `confirm` is set, and goes quiet while the server works. */
export function SubmitButton({
  children,
  className,
  confirm,
  name,
  value,
  pressed,
}: {
  children: ReactNode;
  className: string;
  confirm?: string;
  name?: string;
  value?: string;
  pressed?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      aria-pressed={pressed}
      disabled={pending}
      className={`disabled:opacity-40 ${className}`}
      onClick={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-2xl bg-[#fdecea] px-4 py-3 text-[15px] text-danger">
      {message}
    </p>
  );
}
