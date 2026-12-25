"use client";

import { useLayoutEffect } from "react";

/** Matches the phone's status bar to the header of the page on screen. */
export function ThemeColor({ color }: { color: string }) {
  useLayoutEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
  }, [color]);
  return null;
}
