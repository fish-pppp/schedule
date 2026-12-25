import type { Metadata, Viewport } from "next";
import { Barlow_Semi_Condensed } from "next/font/google";
import { Suspense } from "react";

import "./globals.css";

/** Dates and clock times only. Chinese text uses the phone's own font. */
const barlow = Barlow_Semi_Condensed({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-barlow",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "搭子日程",
    template: "%s · 搭子日程",
  },
  description: "和搭子对齐空闲。一组里约行程，其他组只看到忙碌。",
  appleWebApp: { capable: true, title: "搭子日程", statusBarStyle: "default" },
  formatDetection: { telephone: false, date: false, address: false, email: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffd42e",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className={`${barlow.variable} h-full antialiased`}>
      <body className="min-h-full">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
        >
          跳到内容
        </a>
        <Suspense fallback={<div className="h-40 bg-brand" />}>{children}</Suspense>
      </body>
    </html>
  );
}
