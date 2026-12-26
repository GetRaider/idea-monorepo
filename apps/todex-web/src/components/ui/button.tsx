import type { ComponentProps } from "react";
import Link from "next/link";
import { Button as BaseButton, cn } from "@repo/ui";

/** The one button of Todex: a grainy white primary, everything else is quiet. */
export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonProps) {
  return (
    <BaseButton
      variant={null}
      size={null}
      className={buttonClassName(variant, size, className)}
      {...props}
    />
  );
}

/** A link that looks like a button. */
export function ButtonLink({
  variant = "secondary",
  size = "sm",
  className,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      className={cn(
        "inline-flex items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-white/30",
        buttonClassName(variant, size, className),
      )}
      {...props}
    />
  );
}

function buttonClassName(
  variant: ButtonVariant,
  size: ButtonSize,
  className?: string,
) {
  return cn(
    "shrink-0 whitespace-nowrap text-[13px] font-medium transition-[color,background-color,border-color,box-shadow,opacity,transform] duration-fast ease-out-soft active:scale-[0.97]",
    VARIANT_CLASS[variant],
    SIZE_CLASS[size],
    className,
  );
}

export const secondaryButtonClassName =
  "border border-[#2a2a2f] bg-[linear-gradient(180deg,#1f1f23,#17171a)] text-[#e6e6e9] shadow-[inset_0_1px_0_rgba(255,255,255,0.043)] hover:border-[#35353b] hover:bg-[linear-gradient(180deg,#26262b,#1c1c20)] hover:text-white";

const VARIANT_CLASS = {
  primary: "primary-noise rounded-[10px]",
  secondary: cn("rounded-[9px]", secondaryButtonClassName),
  ghost:
    "rounded-[9px] text-[#8d8d93] hover:bg-white/[0.05] hover:text-[#dedee2]",
  danger:
    "rounded-[9px] bg-[linear-gradient(180deg,#d4473f,#b83a33)] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_6px_18px_-8px_rgba(229,83,75,0.6)] hover:brightness-110",
};

const SIZE_CLASS = {
  sm: "h-[26px] gap-1.5 px-[9px] text-[12.5px]",
  md: "h-[30px] gap-1.5 px-3",
  lg: "h-8 gap-1.5 px-4",
  icon: "size-[30px] p-0",
};

type ButtonVariant = keyof typeof VARIANT_CLASS;
type ButtonSize = keyof typeof SIZE_CLASS;

interface ButtonProps extends Omit<
  ComponentProps<typeof BaseButton>,
  "variant" | "size"
> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

interface ButtonLinkProps extends ComponentProps<typeof Link> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}
