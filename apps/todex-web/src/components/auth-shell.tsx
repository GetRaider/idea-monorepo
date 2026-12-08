"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

export function AuthShell({
  title,
  subtitle,
  backHref,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  backHref?: string;
  children: ReactNode;
}) {
  return (
    <main className="relative flex min-h-screen items-center justify-center bg-background p-4">
      <div className="absolute left-6 top-6 flex items-center gap-3">
        <Image
          src="/todex-mark.png"
          alt=""
          width={160}
          height={160}
          quality={100}
          className="size-10 shrink-0"
          priority
        />
        <span className="text-2xl font-semibold text-foreground">Todex</span>
      </div>
      <div className="w-full max-w-[440px] rounded-2xl border border-border bg-panel px-8 py-11">
        {backHref ? (
          <Link
            href={backHref}
            className="mb-6 inline-flex text-sm text-muted-foreground hover:text-foreground"
          >
            ← Back
          </Link>
        ) : null}
        <div className="text-center">
          <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
          {subtitle ? (
            <p className="mx-auto mt-4 max-w-[40ch] text-sm leading-relaxed text-muted-foreground">
              {subtitle}
            </p>
          ) : null}
        </div>
        <div className="mt-8">{children}</div>
      </div>
    </main>
  );
}
