"use client";

import { PlusIcon } from "../icons";

export function NewTabButton() {
  return (
    <button
      type="button"
      aria-label="New tab"
      className="grid size-[30px] shrink-0 place-items-center rounded-[9px] border border-[#232327] text-[#a5a5ab] transition-colors hover:border-[#2f2f35] hover:bg-white/[0.03] hover:text-white"
    >
      <PlusIcon size={14} />
    </button>
  );
}
