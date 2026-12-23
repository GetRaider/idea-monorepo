import type { CSSProperties, ReactNode } from "react";

import { BoardIcon } from "@components/icons";

export function SpaceTile({ color, size, children }: SpaceTileProps) {
  return (
    <span
      aria-hidden
      className="flex size-[var(--space-tile-size)] shrink-0 items-center justify-center rounded-[5px] border border-[color-mix(in_srgb,var(--space-color)_20%,transparent)] bg-[color-mix(in_srgb,var(--space-color)_14%,transparent)] text-[color:var(--space-color)]"
      style={
        {
          "--space-color": color,
          "--space-tile-size": `${size}px`,
        } as CSSProperties
      }
    >
      {children ?? <BoardIcon size={Math.round(size * 0.6)} />}
    </span>
  );
}

interface SpaceTileProps {
  color: string;
  size: number;
  /** Replaces the board icon. */
  children?: ReactNode;
}
