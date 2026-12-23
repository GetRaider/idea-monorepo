"use client";

import { useRef, type ReactElement, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { DropdownMenu, DropdownMenuTrigger, cn } from "@repo/ui";

import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@components/ui";
import { SettingsIcon, TemplateIcon } from "@components/icons";

import { useTemplates, type Template } from "./use-templates";

export const TEMPLATES_PATH = "/knowledge/templates";

/** Lists every template; `children` is the button that opens the list. */
export function TemplateMenu({ label, onPick, children }: TemplateMenuProps) {
  const router = useRouter();
  const templates = useTemplates();
  const pickedRef = useRef<Template | null>(null);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="max-h-[min(480px,var(--radix-dropdown-menu-content-available-height))] w-[300px]"
        onCloseAutoFocus={(event) => {
          const picked = pickedRef.current;
          if (!picked) return;
          // An open menu holds the focus, so a pick waits until it has closed.
          event.preventDefault();
          pickedRef.current = null;
          onPick(picked);
        }}
      >
        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
          {label}
        </DropdownMenuLabel>
        {templates.map((template) => (
          <DropdownMenuItem
            key={template.id}
            className="items-start gap-2.5"
            onSelect={() => {
              pickedRef.current = template;
            }}
          >
            <TemplateIcon
              size={14}
              className="mt-0.5 shrink-0 text-muted-foreground"
            />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-[13px] font-medium leading-tight">
                {template.name}
              </span>
              {template.description ? (
                <span className="line-clamp-2 text-[11.5px] leading-snug text-[#7d7d84]">
                  {template.description}
                </span>
              ) : null}
            </span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="gap-2.5 text-[13px]"
          onSelect={() => router.push(TEMPLATES_PATH)}
        >
          <SettingsIcon size={14} className="shrink-0 text-muted-foreground" />
          Manage templates
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Icon button for the header of an editor. */
export function EditorTemplateButton({
  editorRef,
  className,
}: EditorTemplateButtonProps) {
  return (
    <TemplateMenu
      label="Insert template"
      onPick={(template) => editorRef.current?.insertTemplate(template)}
    >
      <button
        type="button"
        title="Insert template"
        className={cn(
          "inline-flex shrink-0 items-center gap-[5px] text-xs text-muted-foreground hover:text-foreground data-[state=open]:text-foreground",
          className,
        )}
      >
        <TemplateIcon size={13} />
        Template
      </button>
    </TemplateMenu>
  );
}

/** What a mounted editor offers to the buttons around it. */
export interface TemplateTarget {
  insertTemplate: (template: Template) => void;
}

interface TemplateMenuProps {
  label: string;
  onPick: (template: Template) => void;
  children: ReactElement;
}

interface EditorTemplateButtonProps {
  editorRef: RefObject<TemplateTarget | null>;
  className?: string;
}
