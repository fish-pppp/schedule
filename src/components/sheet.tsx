"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

import { Icon } from "@/components/icons";

const CloseSheet = createContext<() => void>(() => {});

/** Closes the sheet around a form once its action has finished without an error. */
export function useCloseWhenSaved(pending: boolean, error: string | undefined) {
  const close = useContext(CloseSheet);
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending && !error) close();
    wasPending.current = pending;
  }, [pending, error, close]);
}

/**
 * A native dialog that slides up from the bottom, or covers the screen.
 * Next keeps left pages mounted but hidden, so it closes itself when its page goes away.
 */
export function Sheet({
  open,
  onClose,
  label,
  full = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  full?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    if (!dialog.open) dialog.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
      dialog.close();
    };
  }, [open]);

  useLayoutEffect(() => () => close.current(), []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={full ? "full-screen" : "sheet"}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      {open ? (
        full ? (
          children
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[20px] font-bold">{label}</h2>
              <button type="button" onClick={onClose} aria-label="关闭" className="press -mr-2 grid size-11 place-items-center">
                <Icon name="close" />
              </button>
            </div>
            <CloseSheet value={onClose}>{children}</CloseSheet>
          </>
        )
      ) : null}
    </dialog>
  );
}
