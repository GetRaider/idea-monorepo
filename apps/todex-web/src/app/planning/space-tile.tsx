import type { CSSProperties } from "react";
import type { Space, SpaceIcon } from "@repo/api/todex";
import {
  Anchor,
  Apple,
  Atom,
  Baby,
  Bike,
  Briefcase,
  Brush,
  Bug,
  Building2,
  Camera,
  Car,
  Cat,
  ChartPie,
  Code,
  Coffee,
  Coins,
  Compass,
  Cpu,
  Crown,
  Database,
  Dog,
  Dumbbell,
  Film,
  FlaskConical,
  Flower2,
  Gamepad2,
  Gem,
  Gift,
  GraduationCap,
  Hammer,
  Handshake,
  Headphones,
  Heart,
  Key,
  Languages,
  Leaf,
  Lightbulb,
  Megaphone,
  Mic,
  Microscope,
  Mountain,
  Music,
  Newspaper,
  Palette,
  PiggyBank,
  Plane,
  Presentation,
  Puzzle,
  Rocket,
  Server,
  Shield,
  Ship,
  ShoppingCart,
  Stethoscope,
  Store,
  Terminal,
  TreePine,
  Trophy,
  Umbrella,
  Users,
  Utensils,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import { BoardIcon, InboxIcon } from "@components/icons";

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
  if (space?.isInbox) return <InboxIcon size={size} />;
  if (!space?.icon) return <BoardIcon size={size} />;
  const Icon = SPACE_ICON_COMPONENTS[space.icon];
  return <Icon size={size} strokeWidth={1.75} />;
}

const SPACE_ICON_COMPONENTS: Record<SpaceIcon, LucideIcon> = {
  briefcase: Briefcase,
  building: Building2,
  store: Store,
  handshake: Handshake,
  users: Users,
  megaphone: Megaphone,
  presentation: Presentation,
  chart: ChartPie,
  wallet: Wallet,
  coins: Coins,
  piggyBank: PiggyBank,
  cart: ShoppingCart,
  rocket: Rocket,
  code: Code,
  terminal: Terminal,
  cpu: Cpu,
  database: Database,
  server: Server,
  bug: Bug,
  wrench: Wrench,
  hammer: Hammer,
  palette: Palette,
  brush: Brush,
  camera: Camera,
  film: Film,
  music: Music,
  headphones: Headphones,
  mic: Mic,
  gamepad: Gamepad2,
  puzzle: Puzzle,
  graduation: GraduationCap,
  flask: FlaskConical,
  atom: Atom,
  microscope: Microscope,
  lightbulb: Lightbulb,
  newspaper: Newspaper,
  languages: Languages,
  heart: Heart,
  dumbbell: Dumbbell,
  bike: Bike,
  stethoscope: Stethoscope,
  apple: Apple,
  utensils: Utensils,
  coffee: Coffee,
  baby: Baby,
  dog: Dog,
  cat: Cat,
  leaf: Leaf,
  tree: TreePine,
  flower: Flower2,
  mountain: Mountain,
  plane: Plane,
  car: Car,
  ship: Ship,
  compass: Compass,
  anchor: Anchor,
  crown: Crown,
  trophy: Trophy,
  gem: Gem,
  gift: Gift,
  shield: Shield,
  key: Key,
  umbrella: Umbrella,
};

interface SpaceTileProps {
  /** Undefined while the Spaces load. */
  space: Pick<Space, "color" | "icon" | "isInbox"> | undefined;
  size: number;
}
