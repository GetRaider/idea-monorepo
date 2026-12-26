import type { ComponentProps, JSX } from "react";

export type UiProps<T extends keyof JSX.IntrinsicElements> = ComponentProps<T>;
