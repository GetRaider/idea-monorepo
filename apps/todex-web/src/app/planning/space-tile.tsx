import type { CSSProperties, ReactNode } from "react";
import type { Space, SpaceIcon } from "@repo/api/todex";
import { Book, Briefcase, Heart } from "lucide-react";

import {
  BoardIcon,
  BoltIcon,
  CalendarIcon,
  GoalIcon,
  InboxIcon,
  KnowledgeIcon,
  SparkleIcon,
} from "@components/icons";

export function SpaceTile({ space, size }: SpaceTileProps) {
  return (
    <span
      aria-hidden
      className="flex size-[var(--space-tile-size)] shrink-0 items-center justify-center rounded-[min(28%,12px)] border border-[color-mix(in_srgb,var(--space-color)_20%,transparent)] bg-[color-mix(in_srgb,var(--space-color)_14%,transparent)] text-[color:var(--space-color)]"
      style={
        {
          "--space-color": space?.color ?? "#a5a9b0",
          "--space-tile-size": `${size}px`,
        } as CSSProperties
      }
    >
      <SpaceGlyph space={space} size={Math.round(size * 0.6)} />
    </span>
  );
}

/** The icon of a Space in the color of the text around it. */
export function SpaceGlyph({ space, size }: SpaceTileProps) {
  const Icon = space?.isInbox
    ? InboxIcon
    : space?.icon
      ? SPACE_ICON_COMPONENTS[space.icon]
      : BoardIcon;
  return <Icon size={size} />;
}

const SPACE_ICON_COMPONENTS: Record<
  SpaceIcon,
  (props: { size: number }) => ReactNode
> = {
  briefcase: ({ size }) => <Briefcase size={size} />,
  spark: SparkleIcon,
  heart: ({ size }) => <Heart size={size} />,
  book: ({ size }) => <Book size={size} />,
  target: GoalIcon,
  calendar: CalendarIcon,
  knowledge: KnowledgeIcon,
  bolt: BoltIcon,
};

interface SpaceTileProps {
  /** Undefined while the Spaces load. */
  space: Pick<Space, "color" | "icon" | "isInbox"> | undefined;
  size: number;
}
