"use client";

import { useEffect, useState } from "react";

import { profile } from "@/data/profile";

import { GitHubIcon, LinkedInIcon, MailIcon } from "./ContactLinks";
import { CheckIcon, CopyIcon } from "./ui";

const SHOW_DELAY_MS = 1200;
const SEEN_KEY = "open-to-roles-seen";

type ToastState = "idle" | "open" | "collapsed";

/**
 * A notification-style card on Home that names the roles Andrew is open to, with direct contacts.
 * It opens by itself (with a soft chime) only on the first visit. Closing it leaves a small
 * "Contact me" launcher in the corner that opens the card again.
 */
export function OpenToRolesToast() {
  const [state, setState] = useState<ToastState>("idle");
  const visible = state === "open";
  const { email, linkedin, github } = profile.contact;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  };

  useEffect(() => {
    let seen = false;
    try {
      seen = window.localStorage.getItem(SEEN_KEY) === "1";
    } catch {
      // Storage can be blocked; then the card simply opens as on a first visit.
    }
    const timer = window.setTimeout(() => {
      if (seen) {
        setState("collapsed");
        return;
      }
      setState("open");
      playChime();
      try {
        window.localStorage.setItem(SEEN_KEY, "1");
      } catch {
        // Ignore: the card will open again next time.
      }
    }, SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
    <button
      type="button"
      onClick={() => setState("open")}
      aria-hidden={state !== "collapsed"}
      tabIndex={state === "collapsed" ? 0 : -1}
      className={`fixed bottom-4 right-4 z-40 inline-flex h-11 items-center gap-2.5 rounded-full border border-ember/40 bg-ink-raised pl-4 pr-5 text-sm font-medium text-cream shadow-[0_16px_40px_-12px_rgba(0,0,0,0.75),0_0_24px_-6px_rgba(242,162,90,0.35)] transition-[opacity,transform,border-color] duration-500 hover:border-ember sm:bottom-5 sm:right-5 ${
        state === "collapsed" ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
      }`}
    >
      <span aria-hidden="true" className="relative flex size-2">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-ember/60 motion-reduce:animate-none" />
        <span className="relative inline-flex size-2 rounded-full bg-ember" />
      </span>
      Contact me
    </button>
    <aside
      aria-label="Open to new opportunities"
      aria-hidden={!visible}
      inert={!visible}
      className={`fixed inset-x-4 bottom-4 z-40 rounded-2xl border border-ember/25 bg-ink-raised shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75),0_0_0_1px_rgba(242,162,90,0.05)] backdrop-blur-md transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[28rem] ${
        visible
          ? "translate-y-0 opacity-100"
          : "pointer-events-none translate-y-3 opacity-0"
      }`}
    >
      {/* Ember accent: a top hairline and a soft glow in the corner. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,#f2a25a,transparent)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"><div className="absolute -right-16 -top-16 size-44 rounded-full bg-ember/15 blur-3xl" /></div>

      <div className="relative p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-ember">
            <span aria-hidden="true" className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-ember/60 motion-reduce:animate-none" />
              <span className="relative inline-flex size-2 rounded-full bg-ember" />
            </span>
            Open to new opportunities
          </p>
          <button
            type="button"
            onClick={() => setState("collapsed")}
            aria-label="Close"
            className="-mr-2 -mt-1 inline-flex size-8 items-center justify-center rounded-full text-mist transition-colors hover:bg-white/[0.06] hover:text-cream"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="size-4">
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <p className="mt-3 text-[14px] leading-relaxed text-cream [text-wrap:pretty]">
          I&apos;m exploring{" "}
          {profile.roles.map((role, index) => (
            <span key={role}>
              <span className="font-medium text-ember-strong">{role}</span>
              {roleSeparator(index, profile.roles.length)}
            </span>
          ))}{" "}
          opportunities, ideally in product-driven teams where engineering and product thinking come together.
        </p>
        <p className="mt-2 flex gap-2 text-sm leading-relaxed text-mist">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mt-0.5 size-4 shrink-0 text-ember/80">
            <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" strokeLinejoin="round" />
            <circle cx="12" cy="10" r="2.2" />
          </svg>
          <span>
            Open to remote roles worldwide and relocation to the US. Currently, I&apos;m based in {profile.location}.
          </span>
        </p>

        <div className="mt-4 border-t border-white/[0.08] pt-4">
          <p className="text-sm font-medium text-cream">Think we&apos;d be a good fit? Let&apos;s talk:</p>
          <div className="mt-3 flex gap-2">
            <a
              href={`mailto:${email}`}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-ember px-4 text-sm font-medium text-ink transition-colors hover:bg-ember-strong"
            >
              <MailIcon /> Email me
            </a>
            <button
              type="button"
              onClick={copyEmail}
              aria-label={copied ? "Email copied" : "Copy email address"}
              className="group/copy relative inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-white/15 text-cream transition-colors hover:border-ember/60 hover:text-ember"
            >
              {copied ? <CheckIcon className="size-4 text-ember" /> : <CopyIcon className="size-4" />}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-md border border-ember/30 bg-[#111a26] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-cream opacity-0 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.7)] transition-[opacity,transform] delay-100 group-hover/copy:translate-y-0 group-hover/copy:opacity-100 group-focus-visible/copy:translate-y-0 group-focus-visible/copy:opacity-100"
              >
                {copied ? "Copied" : "Copy email"}
              </span>
            </button>
            <span aria-live="polite" className="sr-only">
              {copied ? "Email copied to clipboard" : ""}
            </span>
            <a
              href={linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 px-4 text-sm text-cream transition-colors hover:border-ember/60 hover:text-ember"
            >
              <LinkedInIcon /> LinkedIn<span className="sr-only"> (opens in a new tab)</span>
            </a>
            <a
              href={github}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub (opens in a new tab)"
              className="inline-flex size-10 items-center justify-center rounded-full border border-white/15 text-cream transition-colors hover:border-ember/60 hover:text-ember"
            >
              <GitHubIcon />
            </a>
          </div>
        </div>
      </div>
    </aside>
    </>
  );
}

function roleSeparator(index: number, count: number) {
  if (index === count - 1) return "";
  if (index === count - 2) return count > 2 ? ", and " : " and ";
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
