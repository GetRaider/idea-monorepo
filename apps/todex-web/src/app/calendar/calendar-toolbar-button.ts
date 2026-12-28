export const toolbarButtonClassName =
  "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-[9px] border border-[#2a2a2f] bg-[linear-gradient(180deg,#1f1f23,#17171a)] px-3 text-[12.5px] font-medium text-[#e6e6e9] shadow-[inset_0_1px_0_rgba(255,255,255,0.045)] outline-none transition-colors hover:border-[#35353b] hover:text-white focus-visible:ring-2 focus-visible:ring-white/30 disabled:pointer-events-none disabled:opacity-50 aria-pressed:border-[#3a3a41] aria-pressed:bg-[linear-gradient(180deg,#2a2a30,#202024)] aria-pressed:text-white data-[state=open]:border-[#3a3a41] data-[state=open]:text-white";

export const toolbarButtonActiveClassName =
  "border-[#3a3a41] bg-[linear-gradient(180deg,#2a2a30,#202024)] text-white";

export const toolbarBadgeClassName =
  "inline-grid h-4 min-w-4 place-items-center rounded-full bg-[#dadadd] px-1 text-[10.5px] font-semibold tabular-nums text-[#080808]";

export const toolbarIconButtonClassName = "w-8 px-0";

/** Hidden when the window or the toolbar itself is too narrow for text. */
export const toolbarLabelClassName =
  "max-[1179px]:hidden group-data-[compact]/toolbar:hidden";
