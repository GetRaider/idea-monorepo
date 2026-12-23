import { z } from "zod";

export const SPACE_ICONS = [
  "briefcase",
  "spark",
  "heart",
  "book",
  "target",
  "calendar",
  "knowledge",
  "bolt",
] as const;

export const DEFAULT_SPACE_ICON: SpaceIcon = "spark";

export const SpaceIconSchema = z.enum(SPACE_ICONS);

export type SpaceIcon = (typeof SPACE_ICONS)[number];
