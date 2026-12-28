import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Suspense, type ReactNode } from "react";

import { Spinner, Toaster } from "@repo/ui";

import { QueryProvider } from "../providers/query-provider";
import { AppFrame } from "../components/AppFrame";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: "Todex",
    template: "%s | Todex",
  },
  description: "Tasks, calendar, and docs",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={inter.className} suppressHydrationWarning>
        <QueryProvider>
          <Suspense fallback={<Spinner delay={150} className="min-h-screen" />}>
            <AppFrame>{children}</AppFrame>
          </Suspense>
          {/* `ToastCard` draws the whole toast. */}
          <Toaster position="bottom-right" toastOptions={{}} />
        </QueryProvider>
      </body>
    </html>
  );
}
