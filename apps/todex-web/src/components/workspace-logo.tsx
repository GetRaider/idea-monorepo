import type { CSSProperties } from "react";

/** The uploaded logo, or the Todex mark. The mark has wide margins, so it is zoomed in. */
export function WorkspaceLogo({ logo, size }: WorkspaceLogoProps) {
  return (
    <span
      className="relative block size-[var(--logo-size)] shrink-0 overflow-hidden rounded-[30%] bg-[linear-gradient(145deg,#ffffff,#c9c9cf_55%,#f3f3f5)] shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_4px_12px_-4px_rgba(0,0,0,0.8)]"
      style={{ "--logo-size": `${size}px` } as CSSProperties}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- next/image flashes on navigation */}
      <img
        src={logo ?? "/todex-mark.png"}
        alt=""
        decoding="sync"
        fetchPriority="high"
        className={
          logo
            ? "block size-full object-cover"
            : "absolute -inset-[31%] size-[162%] max-w-none object-cover"
        }
      />
    </span>
  );
}

interface WorkspaceLogoProps {
  logo: string | null;
  size: number;
}
