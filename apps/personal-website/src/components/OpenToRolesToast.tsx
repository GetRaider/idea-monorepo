"use client";

import { useEffect, useState } from "react";

import { profile } from "@/data/profile";

import { ContactLinks } from "./ContactLinks";
import { monoLabel } from "./ui";

const DISMISSED_KEY = "open-to-roles-dismissed";
const SHOW_DELAY_MS = 1200;

/** A notification-style card on Home that names the roles Andrew is open to, with direct contacts. Dismissal lasts for the session. */
export function OpenToRolesToast() {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (window.sessionStorage.getItem(DISMISSED_KEY)) return;
    setMounted(true);
    const timer = window.setTimeout(() => setVisible(true), SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const dismiss = () => {
    window.sessionStorage.setItem(DISMISSED_KEY, "1");
    setVisible(false);
  };

  if (!mounted) return null;

  return (
    <aside
      aria-label="Open to roles"
      aria-hidden={!visible}
      inert={!visible}
      className={`fixed inset-x-4 bottom-4 z-40 rounded-2xl border border-white/12 bg-ink-raised p-5 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.7)] backdrop-blur-md transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[23rem] ${
        visible
          ? "translate-y-0 opacity-100"
          : "pointer-events-none translate-y-3 opacity-0"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className={`${monoLabel} flex items-center gap-2`}>
          <span aria-hidden="true" className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-ember/60 motion-reduce:animate-none" />
            <span className="relative inline-flex size-2 rounded-full bg-ember" />
          </span>
          Open to work
        </p>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          className="-mr-2 -mt-1 inline-flex size-8 items-center justify-center rounded-full text-mist transition-colors hover:bg-white/[0.06] hover:text-cream"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            className="size-4"
          >
            <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-cream">
        Hey! I&apos;m open to{" "}
        {profile.roles.map((role, index) => (
          <span key={role}>
            <span className="text-ember">{role}</span>
            {roleSeparator(index, profile.roles.length)}
          </span>
        ))}{" "}
        roles, {profile.location.toLowerCase()}.
      </p>
      <p className="mt-2 text-sm text-mist">What do you think? Text me:</p>
      <ContactLinks variant="icons" className="mt-3" />
    </aside>
  );
}

function roleSeparator(index: number, count: number) {
  if (index === count - 1) return "";
  if (index === count - 2) return " and ";
  return ", ";
}
