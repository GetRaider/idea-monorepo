"use client";

import { useState } from "react";
import Link from "next/link";
import {
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui";

import { signOut, useSession } from "@lib/auth-client";

import { sidebarRowClassName } from "./app-sidebar.ui";
import { KeyboardShortcutsDialog } from "./keyboard-shortcuts-dialog";

export function AccountMenu() {
  const { data: session } = useSession();
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const name = session?.user.name ?? "";
  const email = session?.user.email ?? "";

  const handleSignOut = async () => {
    await signOut();
    window.location.replace("/sign-in");
  };

  return (
    <div className="mt-2 shrink-0">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Account"
            className={cn(sidebarRowClassName(false), "h-11")}
          >
            <AccountIdentity name={name} email={email} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-56">
          <DropdownMenuLabel className="flex items-center gap-2.5 font-normal">
            <AccountIdentity name={name} email={email} />
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/settings#profile">Profile</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/settings">Settings</Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setShortcutsOpen(true)}>
            Keyboard shortcuts
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={handleSignOut}>Sign out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {shortcutsOpen ? (
        <KeyboardShortcutsDialog onClose={() => setShortcutsOpen(false)} />
      ) : null}
    </div>
  );
}

function AccountIdentity({ name, email }: { name: string; email: string }) {
  return (
    <>
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#f0b9a5] text-[11px] font-semibold text-[#080808]">
        {name.charAt(0).toUpperCase() || "T"}
      </span>
      <span className="flex min-w-0 flex-1 flex-col text-left">
        <b className="truncate text-[13px] font-medium leading-tight text-[#dedee2]">
          {name}
        </b>
        <small className="truncate text-[11px] leading-tight text-[#5b5b62]">
          {email}
        </small>
      </span>
    </>
  );
}
