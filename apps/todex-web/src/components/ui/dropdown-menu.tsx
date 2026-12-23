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
  DropdownMenuContent as BaseDropdownMenuContent,
  DropdownMenuItem as BaseDropdownMenuItem,
  DropdownMenuLabel as BaseDropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator as BaseDropdownMenuSeparator,
  DropdownMenuSubContent as BaseDropdownMenuSubContent,
  DropdownMenuSubTrigger as BaseDropdownMenuSubTrigger,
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

export function DropdownMenuContent({
  title,
  footer,
  className,
  bodyClassName,
  children,
  ...props
}: MenuContentProps<typeof BaseDropdownMenuContent>) {
  return (
    <BaseDropdownMenuContent
      className={cn(
        menuFrameClassName(title !== undefined),
        "z-[6000] min-w-[200px]",
        className,
      )}
      {...props}
    >
      <MenuShell title={title} footer={footer} className={bodyClassName}>
        {children}
      </MenuShell>
    </BaseDropdownMenuContent>
  );
}

export function DropdownMenuSubContent({
  title,
  footer,
  className,
  bodyClassName,
  children,
  ...props
}: MenuContentProps<typeof BaseDropdownMenuSubContent>) {
  return (
    <DropdownMenuPortal>
      <BaseDropdownMenuSubContent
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
      </BaseDropdownMenuSubContent>
    </DropdownMenuPortal>
  );
}

export function DropdownMenuItem({
  danger = false,
  className,
  ...props
}: ComponentProps<typeof BaseDropdownMenuItem> & { danger?: boolean }) {
  return (
    <BaseDropdownMenuItem
      className={cn(
        menuItemClassName,
        danger && menuDangerClassName,
        className,
      )}
      {...props}
    />
  );
}

export function DropdownMenuCheckboxItem({
  checked,
  onCheckedChange,
  children,
  ...props
}: CheckboxItemProps) {
  return (
    <DropdownMenuItem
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
    </DropdownMenuItem>
  );
}

export function DropdownMenuRadioGroup({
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

export function DropdownMenuRadioItem({
  value,
  children,
  ...props
}: ComponentProps<typeof BaseDropdownMenuItem> & { value: string }) {
  const group = use(RadioGroupContext);
  const checked = group?.value === value;
  return (
    <DropdownMenuItem
      role="menuitemradio"
      aria-checked={checked}
      onSelect={() => group?.onValueChange(value)}
      {...props}
    >
      {children}
      {checked ? <MenuCheck /> : null}
    </DropdownMenuItem>
  );
}

export function DropdownMenuSubTrigger({
  className,
  ...props
}: ComponentProps<typeof BaseDropdownMenuSubTrigger>) {
  return (
    <BaseDropdownMenuSubTrigger
      className={cn(menuItemClassName, className)}
      {...props}
    />
  );
}

export function DropdownMenuLabel({
  className,
  ...props
}: ComponentProps<typeof BaseDropdownMenuLabel>) {
  return (
    <BaseDropdownMenuLabel
      className={cn(menuLabelClassName, className)}
      {...props}
    />
  );
}

export function DropdownMenuSeparator({
  className,
  ...props
}: ComponentProps<typeof BaseDropdownMenuSeparator>) {
  return (
    <BaseDropdownMenuSeparator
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
  onValueChange: (value: string) => void;
}

interface CheckboxItemProps extends ComponentProps<
  typeof BaseDropdownMenuItem
> {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}
