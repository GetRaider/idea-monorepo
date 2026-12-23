"use client";

import {
  createContext,
  use,
  type ComponentProps,
  type ElementType,
  type ReactNode,
} from "react";
import {
  cn,
  ContextMenuContent as BaseContextMenuContent,
  ContextMenuItem as BaseContextMenuItem,
  ContextMenuLabel as BaseContextMenuLabel,
  ContextMenuPortal,
  ContextMenuSeparator as BaseContextMenuSeparator,
  ContextMenuSubContent as BaseContextMenuSubContent,
  ContextMenuSubTrigger as BaseContextMenuSubTrigger,
} from "@repo/ui";

import {
  MenuCheck,
  MenuCheckBox,
  MenuShell,
  menuDangerClassName,
  menuFrameClassName,
  menuItemClassName,
  menuLabelClassName,
  menuSeparatorClassName,
} from "./menu-shell";

export function ContextMenuContent({
  title,
  footer,
  className,
  bodyClassName,
  children,
  ...props
}: MenuContentProps<typeof BaseContextMenuContent>) {
  return (
    <BaseContextMenuContent
      className={cn(
        menuFrameClassName(title !== undefined),
        "z-[6000] min-w-[210px] max-h-[var(--radix-context-menu-content-available-height)]",
        className,
      )}
      {...props}
    >
      <MenuShell title={title} footer={footer} className={bodyClassName}>
        {children}
      </MenuShell>
    </BaseContextMenuContent>
  );
}

export function ContextMenuSubContent({
  title,
  footer,
  className,
  bodyClassName,
  children,
  ...props
}: MenuContentProps<typeof BaseContextMenuSubContent>) {
  return (
    <ContextMenuPortal>
      <BaseContextMenuSubContent
        className={cn(
          menuFrameClassName(title !== undefined),
          "z-[6000] max-h-80 min-w-[200px]",
          className,
        )}
        {...props}
      >
        <MenuShell title={title} footer={footer} className={bodyClassName}>
          {children}
        </MenuShell>
      </BaseContextMenuSubContent>
    </ContextMenuPortal>
  );
}

export function ContextMenuItem({
  danger = false,
  className,
  ...props
}: ComponentProps<typeof BaseContextMenuItem> & { danger?: boolean }) {
  return (
    <BaseContextMenuItem
      className={cn(
        menuItemClassName,
        danger && menuDangerClassName,
        className,
      )}
      {...props}
    />
  );
}

export function ContextMenuCheckboxItem({
  checked,
  onCheckedChange,
  children,
  ...props
}: CheckboxItemProps) {
  return (
    <ContextMenuItem
      role="menuitemcheckbox"
      aria-checked={checked}
      onSelect={(event) => {
        event.preventDefault();
        onCheckedChange(!checked);
      }}
      {...props}
    >
      <MenuCheckBox checked={checked} />
      {children}
    </ContextMenuItem>
  );
}

export function ContextMenuRadioGroup({
  value,
  onValueChange,
  children,
}: RadioGroupValue & { children: ReactNode }) {
  return (
    <RadioGroupContext.Provider value={{ value, onValueChange }}>
      <div role="group">{children}</div>
    </RadioGroupContext.Provider>
  );
}

export function ContextMenuRadioItem({
  value,
  children,
  ...props
}: ComponentProps<typeof BaseContextMenuItem> & { value: string }) {
  const group = use(RadioGroupContext);
  const checked = group?.value === value;
  return (
    <ContextMenuItem
      role="menuitemradio"
      aria-checked={checked}
      onSelect={() => group?.onValueChange?.(value)}
      {...props}
    >
      {children}
      {checked ? <MenuCheck /> : null}
    </ContextMenuItem>
  );
}

export function ContextMenuSubTrigger({
  className,
  ...props
}: ComponentProps<typeof BaseContextMenuSubTrigger>) {
  return (
    <BaseContextMenuSubTrigger
      className={cn(menuItemClassName, className)}
      {...props}
    />
  );
}

export function ContextMenuLabel({
  className,
  ...props
}: ComponentProps<typeof BaseContextMenuLabel>) {
  return (
    <BaseContextMenuLabel
      className={cn(menuLabelClassName, className)}
      {...props}
    />
  );
}

export function ContextMenuSeparator({
  className,
  ...props
}: ComponentProps<typeof BaseContextMenuSeparator>) {
  return (
    <BaseContextMenuSeparator
      className={cn(menuSeparatorClassName, className)}
      {...props}
    />
  );
}

const RadioGroupContext = createContext<RadioGroupValue | null>(null);

type MenuContentProps<Content extends ElementType> = Omit<
  ComponentProps<Content>,
  "title"
> & {
  title?: ReactNode;
  footer?: ReactNode;
  bodyClassName?: string;
};

interface RadioGroupValue {
  value: string;
  /** Left out when the items act on their own. */
  onValueChange?: (value: string) => void;
}

interface CheckboxItemProps extends ComponentProps<typeof BaseContextMenuItem> {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}
