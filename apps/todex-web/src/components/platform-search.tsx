"use client";

import {
  createContext,
  Fragment,
  use,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type MutableRefObject,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import type { Task } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { todexClient } from "@lib/todex-client";
import { useWeekStart } from "@lib/use-week-start";

import {
  endOfWeek,
  localToday,
} from "../app/planning/counters/counter-helpers";
import { useCounterList } from "../app/planning/counters/use-counters";
import { StatusGlyph } from "../app/planning/task-board.ui";
import { useCountersEnabled } from "../app/settings/use-counters-enabled";
import { EmptyState } from "./empty-state";
import {
  BoardIcon,
  CalendarIcon,
  CounterIcon,
  DocsIcon,
  GoalIcon,
  LayersIcon,
  SearchIcon,
  TaskIcon,
} from "./icons";
import {
  Palette,
  PaletteHint,
  PaletteKey,
  type PaletteCloseHandle,
} from "./palette";
import {
  SEARCH_FILTERS,
  searchHits,
  type SearchFilter,
  type SearchHitKind,
} from "./search-hits";
import { readRecents } from "./shell/recents";

export function PlatformSearchProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const closeRef = useRef<PaletteCloseHandle>({ requestClose: null });

  function finishClose() {
    setQuery("");
    setOpen(false);
  }

  function close() {
    if (closeRef.current.requestClose) {
      closeRef.current.requestClose();
      return;
    }
    finishClose();
  }

  function openSearch() {
    setOpen(true);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "f" || !event.metaKey) return;
      if (event.shiftKey || event.altKey || event.repeat) return;
      event.preventDefault();
      if (closeRef.current.requestClose) {
        closeRef.current.requestClose();
        return;
      }
      setOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <PlatformSearchContext.Provider
      value={{ query, setQuery, openSearch, close }}
    >
      {children}
      {open ? (
        <SearchPalette
          query={query}
          closeRef={closeRef}
          onQuery={setQuery}
          onClose={finishClose}
        />
      ) : null}
    </PlatformSearchContext.Provider>
  );
}

export function usePlatformSearch() {
  const value = use(PlatformSearchContext);
  if (!value) {
    throw new Error(
      "usePlatformSearch must be used within PlatformSearchProvider",
    );
  }
  return value;
}

export function SearchButton({ compact = false }: { compact?: boolean }) {
  const { openSearch } = usePlatformSearch();

  return (
    <button
      type="button"
      aria-label="Search"
      onClick={openSearch}
      className={cn(
        "mr-1.5 flex h-7 shrink-0 items-center gap-2 rounded-[7px] border border-[#26262b] bg-[linear-gradient(#1f1f23,#17171a)] pl-[9px] pr-1.5 text-[12.5px] text-[#8d8d93] shadow-[inset_0_1px_0_rgba(255,255,255,0.043)] transition-colors hover:border-[#34343a] hover:text-[#dedee2]",
        !compact && "min-[1321px]:w-[260px]",
      )}
    >
      <SearchIcon size={13} />
      <span
        className={cn(
          "hidden min-w-0 flex-1 truncate text-left text-[#7a7a80]",
          !compact && "min-[1321px]:block",
        )}
      >
        Search tasks, docs, goals…
      </span>
      <kbd className="rounded border border-white/10 bg-white/[0.03] px-[5px] py-px font-sans text-[10.5px] leading-[14px] text-[#8a8a90]">
        ⌘F
      </kbd>
    </button>
  );
}

function SearchPalette({
  query,
  closeRef,
  onQuery,
  onClose,
}: {
  query: string;
  closeRef: MutableRefObject<PaletteCloseHandle>;
  onQuery: (query: string) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<SearchFilter>("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const [recents] = useState(readRecents);
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);
  const { catalog, isPending } = useSearchCatalog();
  const listRef = useRef<HTMLDivElement>(null);
  const rows = searchRows(debouncedQuery, filter);

  useEffect(() => setActiveIndex(0), [debouncedQuery, filter]);

  useEffect(() => {
    listRef.current
      ?.querySelector("[data-active]")
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  function searchRows(text: string, kind: SearchFilter): SearchRow[] {
    const recentRows: SearchRow[] =
      text.trim() || kind !== "all"
        ? []
        : recents.map((recent) => ({
            group: "Recent",
            kind: recent.kind,
            id: recent.id,
            title: recent.label,
            detail: "",
            href: recent.href,
          }));
    return [
      ...recentRows,
      ...searchHits({ ...catalog, query: text, filter: kind }).map((hit) => ({
        ...hit,
        group: KIND_GROUP[hit.kind],
      })),
    ];
  }

  function close() {
    closeRef.current.requestClose?.();
  }

  function moveFilter(step: number) {
    const index = SEARCH_FILTERS.indexOf(filter) + step;
    setFilter(
      SEARCH_FILTERS[(index + SEARCH_FILTERS.length) % SEARCH_FILTERS.length] ??
        "all",
    );
  }

  return (
    <Palette
      label="Search"
      closeRef={closeRef}
      onClose={onClose}
      footer={
        <>
          <PaletteHint keys={["↑", "↓"]}>move</PaletteHint>
          <PaletteHint keys={["Tab"]}>type</PaletteHint>
          <PaletteHint keys={["↵"]}>open</PaletteHint>
          <PaletteHint keys={["⌘K"]}>create new</PaletteHint>
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        const row =
          query === debouncedQuery
            ? rows[activeIndex]
            : searchRows(query, filter)[0];
        if (!row) return;
        router.push(row.href);
        close();
      }}
      onKeyDown={(event) => {
        // The shortcut for Create opens it from the window; this one steps aside.
        if (event.metaKey && event.key.toLowerCase() === "k") close();
        if (event.key === "Tab") {
          event.preventDefault();
          moveFilter(event.shiftKey ? -1 : 1);
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        if (rows.length === 0) return;
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActiveIndex((index) => (index + step + rows.length) % rows.length);
      }}
    >
      <div className="flex min-h-[52px] shrink-0 items-center gap-2.5 px-3 text-[#8d8d93]">
        <SearchIcon size={16} />
        <input
          autoFocus
          value={query}
          placeholder="Search tasks, docs, goals, Spaces, events…"
          aria-label="Search"
          className="min-w-0 flex-1 bg-transparent text-[15px] text-[#dedee2] outline-none placeholder:text-[#6f6f76]"
          onChange={(event) => onQuery(event.target.value)}
        />
        <PaletteKey>esc</PaletteKey>
      </div>
      <div
        role="tablist"
        aria-label="Result type"
        className="flex shrink-0 gap-1 overflow-x-auto px-1.5 pb-2"
      >
        {SEARCH_FILTERS.map((option) => (
          <button
            key={option}
            type="button"
            role="tab"
            tabIndex={-1}
            aria-selected={option === filter}
            className="h-[26px] shrink-0 rounded-[7px] border border-transparent px-2.5 text-[12.5px] capitalize text-[#8d8d93] hover:text-[#dedee2] aria-selected:border-[#2e2e33] aria-selected:bg-[#1f1f23] aria-selected:text-[#dedee2]"
            onClick={() => setFilter(option)}
          >
            {option}
          </button>
        ))}
      </div>
      <div
        ref={listRef}
        className="max-h-[min(468px,60vh)] min-h-[132px] overflow-y-auto rounded-[11px] border border-[#222226] bg-[#141416] p-1"
      >
        {rows.length === 0 ? (
          <EmptyState size="sm" icon={SearchIcon} title={emptyTitle()} />
        ) : (
          rows.map((row, index) => (
            <Fragment key={`${row.group}-${row.kind}-${row.id}`}>
              {row.group !== rows[index - 1]?.group ? (
                <p className="px-2.5 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5b5b62]">
                  {row.group}
                </p>
              ) : null}
              <Link
                href={row.href}
                tabIndex={-1}
                data-active={index === activeIndex || undefined}
                className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[#8d8d93] data-[active]:bg-[#232328]"
                onMouseMove={() => setActiveIndex(index)}
                onClick={close}
              >
                <RowIcon row={row} />
                <span className="min-w-0 flex-1 truncate text-[#dedee2]">
                  {row.title}
                </span>
                <span className="max-w-[45%] shrink-0 truncate">
                  {row.detail}
                </span>
              </Link>
            </Fragment>
          ))
        )}
      </div>
    </Palette>
  );

  function emptyTitle() {
    if (isPending) return "Searching…";
    const text = debouncedQuery.trim();
    return text ? `Nothing found for “${text}”` : "Nothing here yet";
  }
}

function RowIcon({ row }: { row: SearchRow }) {
  if (row.status) return <StatusGlyph status={row.status} />;
  const Icon = KIND_ICON[row.kind];
  return <Icon size={15} className="shrink-0" />;
}

function useSearchCatalog() {
  const { enabled: countersEnabled } = useCountersEnabled();
  const spacesQuery = useQuery({
    queryKey: ["spaces"],
    queryFn: () => todexClient.spaces.list(),
  });
  const docsQuery = useQuery({
    queryKey: ["docs"],
    queryFn: () => todexClient.docs.list(),
  });
  const spaceIds = (spacesQuery.data ?? []).map((space) => space.id).join("\n");
  const tasksQuery = useQuery({
    queryKey: ["tasks", "search", spaceIds],
    queryFn: () =>
      Promise.all(
        (spacesQuery.data ?? []).map((space) =>
          todexClient.tasks.list({ spaceId: space.id }),
        ),
      ).then((lists) => lists.flat()),
    enabled: spacesQuery.isSuccess,
  });
  const epicsQuery = useQuery({
    queryKey: ["epics", "search", spaceIds],
    queryFn: () =>
      Promise.all(
        (spacesQuery.data ?? []).map((space) =>
          todexClient.epics.list(space.id),
        ),
      ).then((lists) => lists.flat()),
    enabled: spacesQuery.isSuccess,
  });
  const eventsQuery = useQuery({
    queryKey: ["calendar", "search", SEARCH_WINDOW.from, SEARCH_WINDOW.to],
    queryFn: () => todexClient.calendar.events.list(SEARCH_WINDOW),
  });
  const countersQuery = useCounterList(
    "active",
    endOfWeek(localToday(), useWeekStart()),
    countersEnabled,
  );
  return {
    catalog: {
      spaces: spacesQuery.data ?? [],
      docs: docsQuery.data ?? [],
      tasks: tasksQuery.data ?? [],
      epics: epicsQuery.data ?? [],
      events: eventsQuery.data ?? [],
      counters: countersQuery.data ?? [],
    },
    isPending: [
      spacesQuery,
      docsQuery,
      tasksQuery,
      epicsQuery,
      eventsQuery,
    ].some((item) => item.isLoading),
  };
}

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timeoutId);
  }, [value, delayMs]);
  return debounced;
}

const KIND_GROUP: Record<SearchHitKind, string> = {
  task: "Tasks",
  epic: "Epics",
  doc: "Docs",
  goal: "Goals",
  counter: "Counters",
  event: "Events",
  space: "Spaces",
};

const KIND_ICON = {
  task: TaskIcon,
  epic: LayersIcon,
  doc: DocsIcon,
  goal: GoalIcon,
  counter: CounterIcon,
  event: CalendarIcon,
  space: BoardIcon,
};

const SEARCH_DEBOUNCE_MS = 250;
const SEARCH_WINDOW = searchWindow();

function searchWindow() {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  from.setMonth(from.getMonth() - 6);
  const to = new Date();
  to.setHours(0, 0, 0, 0);
  to.setMonth(to.getMonth() + 6);
  return { from: from.toISOString(), to: to.toISOString() };
}

const PlatformSearchContext = createContext<PlatformSearchContextValue | null>(
  null,
);

interface PlatformSearchContextValue {
  query: string;
  setQuery: (query: string) => void;
  openSearch: () => void;
  close: () => void;
}

interface SearchRow {
  group: string;
  kind: SearchHitKind;
  id: string;
  title: string;
  detail: string;
  href: string;
  status?: Task["status"];
}
