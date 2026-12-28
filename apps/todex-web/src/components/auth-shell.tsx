"use client";

import type { ComponentProps, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Input, cn } from "@repo/ui";

/** The frame of every page before sign-in: the mark, one card and its title. */
export function AuthShell({
  title,
  subtitle,
  icon,
  back,
  children,
}: AuthShellProps) {
  return (
    <main className="relative flex min-h-screen flex-col bg-[#060607] text-foreground">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(600px_380px_at_50%_42%,rgba(255,255,255,0.055),transparent_70%),radial-gradient(1px_1px_at_1px_1px,rgba(255,255,255,0.06)_1px,transparent_1.5px)] bg-[size:auto,22px_22px]"
      />
      <header className="relative flex items-center gap-3 px-7 py-[22px]">
        <TodexMark className="size-[34px] rounded-[10px]" />
        <span className="text-lg font-semibold tracking-[-0.01em]">Todex</span>
      </header>
      <div className="relative flex flex-1 flex-col items-center justify-center px-4 pb-[60px]">
        <div className="w-full max-w-[400px] rounded-[22px] border border-[#1c1c1f] bg-[#0b0b0d] p-1.5 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] duration-300 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2">
          <div className="relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-[#222226] bg-[#141416] px-7 pb-[26px] pt-[30px]">
            <span
              aria-hidden
              className="absolute inset-x-[14%] top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
            />
            {back ? <BackLink {...back} /> : null}
            {icon ? (
              <span className="mb-1.5 flex size-12 items-center justify-center self-center rounded-[14px] border border-[#2a2a2f] bg-[#1b1b1e] text-[#d6d6da] [&_svg]:size-[22px]">
                {icon}
              </span>
            ) : back ? null : (
              <TodexMark className="mb-1.5 size-12 self-center rounded-[14px]" />
            )}
            <h1 className="text-center text-[22px] font-semibold leading-tight tracking-[-0.015em]">
              {title}
            </h1>
            {subtitle ? (
              <p className="-mt-1 mb-1.5 text-center text-[13.5px] leading-normal text-muted-foreground">
                {subtitle}
              </p>
            ) : null}
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}

/** A labelled field; `aside` stands at the end of the label's row. */
export function AuthField({
  label,
  aside,
  id,
  className,
  children,
  ...inputProps
}: AuthFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <label htmlFor={id}>{label}</label>
        {aside}
      </div>
      <div className="relative">
        <Input
          id={id}
          className={cn(
            "h-[42px] rounded-[11px] border-[#2a2a2f] bg-[#0f0f11] px-3.5 text-sm aria-[invalid=true]:border-[#f08b85]/60",
            className,
          )}
          {...inputProps}
        />
        {children}
      </div>
    </div>
  );
}

export function AuthError({ id, children }: AuthErrorProps) {
  return (
    <p id={id} role="alert" className="-mt-1 text-xs text-[#f08b85]">
      {children}
    </p>
  );
}

function BackLink({ href, onClick }: AuthBack) {
  const className =
    "-mt-2 mb-1 inline-flex items-center gap-1 self-start rounded text-[12.5px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring";
  const content = (
    <>
      <ChevronLeft className="size-3.5" aria-hidden />
      Back
    </>
  );
  return href ? (
    <Link href={href} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" className={className} onClick={onClick}>
      {content}
    </button>
  );
}

function TodexMark({ className }: { className: string }) {
  return (
    <Image
      src="/todex-mark.png"
      alt=""
      width={160}
      height={160}
      quality={100}
      priority
      className={cn(
        "shrink-0 shadow-[0_0_0_1px_rgba(255,255,255,0.08)]",
        className,
      )}
    />
  );
}

export const authButtonClassName = "h-[42px] w-full rounded-[11px] text-sm";

interface AuthShellProps {
  title: string;
  subtitle?: ReactNode;
  /** Shown above the title in place of the mark. */
  icon?: ReactNode;
  back?: AuthBack;
  children?: ReactNode;
}

interface AuthBack {
  href?: string;
  onClick?: () => void;
}

interface AuthFieldProps extends ComponentProps<typeof Input> {
  id: string;
  label: string;
  aside?: ReactNode;
}

interface AuthErrorProps {
  id?: string;
  children: ReactNode;
}
