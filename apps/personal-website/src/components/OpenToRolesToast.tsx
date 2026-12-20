"use client";

import { useEffect, useState } from "react";

import { profile } from "@/data/profile";

import { ContactLinks } from "./ContactLinks";
import { monoLabel } from "./ui";

const SHOW_DELAY_MS = 1200;

/** A notification-style card on Home that names the roles Andrew is open to, with direct contacts. It slides in with a soft chime on every load. */
export function OpenToRolesToast() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisible(true);
      playChime();
    }, SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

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
          Exploring new roles
        </p>
        <button
          type="button"
          onClick={() => setVisible(false)}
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
        Hey! I&apos;m considering{" "}
        {profile.roles.map((role, index) => (
          <span key={role}>
            <span className="text-ember">{role}</span>
            {roleSeparator(index, profile.roles.length)}
          </span>
        ))}{" "}
        roles, {profile.workPreference}. Based in {profile.location}.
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

/** Two soft sine notes. Browsers keep audio locked until the visitor interacts with the site, so on a cold load this stays silent. */
function playChime() {
  try {
    const context = new AudioContext();
    if (context.state !== "running") {
      void context.close();
      return;
    }
    [659.25, 987.77].forEach((frequency, index) => {
      const start = context.currentTime + index * 0.12;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.65);
    });
    window.setTimeout(() => void context.close(), 1200);
  } catch {
    // Audio is a nicety; the card works without it.
  }
}
