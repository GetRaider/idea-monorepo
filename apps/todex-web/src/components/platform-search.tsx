"use client";

import {
  createContext,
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
import { DocType } from "@repo/api/todex";
import type {
  CalendarEvent,
  DocSummary,
  Epic,
  Space,
  Task,
} from "@repo/api/todex";
import { cn } from "@repo/ui";
import { usePresence } from "@repo/ui/lib/use-presence";

import { tasksUrlHelper } from "@/helpers/tasks-url.helper";
import { todexClient } from "@lib/todex-client";

import { SearchIcon } from "./icons";

export function PlatformSearchProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const closeRef = useRef<CloseHandle>({ requestClose: null });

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
  closeRef: MutableRefObject<CloseHandle>;
  onQuery: (query: string) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const presence = usePresence({ onExited: onClose, exitMs: OVERLAY_EXIT_MS });
  const [activeIndex, setActiveIndex] = useState(0);
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);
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
  const catalog = {
    spaces: spacesQuery.data ?? [],
    docs: docsQuery.data ?? [],
    tasks: tasksQuery.data ?? [],
    epics: epicsQuery.data ?? [],
    events: eventsQuery.data ?? [],
  };
  const results = searchHits({ query: debouncedQuery, ...catalog });
  const pending =
    spacesQuery.isPending ||
    docsQuery.isPending ||
    eventsQuery.isPending ||
    (spacesQuery.isSuccess && (tasksQuery.isPending || epicsQuery.isPending));

  useEffect(() => {
    setActiveIndex(0);
  }, [debouncedQuery]);

  useEffect(() => {
    const handle = closeRef.current;
    handle.requestClose = presence.requestClose;
    return () => {
      handle.requestClose = null;
    };
  }, [closeRef, presence.requestClose]);

  function openResult(hit: SearchHit) {
    router.push(hit.href);
    presence.requestClose();
  }

  return (
    <div
      data-state={presence.state}
      className={cn(
        "fixed inset-0 z-[4000] flex items-start justify-center bg-black/50 p-4 pt-[18vh]",
        OVERLAY_MOTION,
      )}
      onMouseDown={presence.requestClose}
    >
      <form
        ref={presence.ref}
        data-state={presence.state}
        role="dialog"
        aria-label="Search"
        className={cn(
          "w-full max-w-xl overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl",
          PANEL_MOTION,
        )}
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          const hits =
            query === debouncedQuery
              ? results
              : searchHits({ query, ...catalog });
          const hit = hits[query === debouncedQuery ? activeIndex : 0];
          if (hit) openResult(hit);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") presence.requestClose();
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActiveIndex((index) =>
              results.length === 0 ? 0 : (index + 1) % results.length,
            );
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((index) =>
              results.length === 0
                ? 0
                : (index - 1 + results.length) % results.length,
            );
          }
        }}
      >
        <input
          autoFocus
          value={query}
          placeholder="Search"
          aria-label="Search"
          className="w-full bg-transparent px-4 py-4 text-lg text-foreground outline-none placeholder:text-muted-foreground"
          onChange={(event) => onQuery(event.target.value)}
        />
        {debouncedQuery.trim() ? (
          <div className="max-h-80 overflow-y-auto border-t border-border p-1">
            {pending && results.length === 0 ? (
              <p className="px-3 py-2 text-sm text-muted-foreground">
                Searching…
              </p>
            ) : results.length === 0 ? (
              <p className="px-3 py-2 text-sm text-muted-foreground">
                No matches.
              </p>
            ) : (
              results.map((hit, index) => (
                <Link
                  key={`${hit.kind}-${hit.id}`}
                  href={hit.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm",
                    index === activeIndex ? "bg-white/10" : "hover:bg-white/5",
                  )}
                  onMouseMove={() => setActiveIndex(index)}
                  onClick={presence.requestClose}
                >
                  <span className="w-14 shrink-0 text-xs text-muted-foreground">
                    {hit.kind}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{hit.title}</span>
                  {hit.detail ? (
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {hit.detail}
                    </span>
                  ) : null}
                </Link>
              ))
            )}
          </div>
        ) : null}
      </form>
    </div>
  );
}

function searchHits({
  query,
  spaces,
  docs,
  tasks,
  epics,
  events,
}: {
  query: string;
  spaces: Space[];
  docs: DocSummary[];
  tasks: Task[];
  epics: Epic[];
  events: CalendarEvent[];
}) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const spaceNameById = new Map(spaces.map((space) => [space.id, space.name]));
  const hits: SearchHit[] = [
    ...tasks.flatMap((task) => {
      const spaceName = spaceNameById.get(task.spaceId);
      if (!spaceName || !includesQuery(needle, task.summary, task.taskKey))
        return [];
      return [
        {
          id: task.id,
          kind: "Task",
          title: task.summary,
          detail: task.taskKey,
          href: tasksUrlHelper.routing.buildBoardUrl(
            task.spaceId,
            task.taskKey,
          ),
        },
      ];
    }),
    ...docs.flatMap((doc) => {
      if (!includesQuery(needle, doc.title, doc.docKey)) return [];
      const goal = doc.type === DocType.GOAL;
      return [
        {
          id: doc.id,
          kind: goal ? "Goal" : "Doc",
          title: doc.title,
          detail: doc.docKey,
          href: goal ? `/planning/goals/${doc.id}` : `/knowledge/${doc.id}`,
        },
      ];
    }),
    ...epics.flatMap((epic) => {
      const spaceName = spaceNameById.get(epic.spaceId);
      if (!spaceName || !includesQuery(needle, epic.name)) return [];
      return [
        {
          id: epic.id,
          kind: "Epic",
          title: epic.name,
          detail: spaceName,
          href: tasksUrlHelper.routing.buildEpicUrl(epic.spaceId, epic.id),
        },
      ];
    }),
    ...events.flatMap((event) => {
      if (!includesQuery(needle, event.title)) return [];
      return [
        {
          id: event.id,
          kind: "Event",
          title: event.title,
          detail: "",
          href: `/calendar/events/${event.id}`,
        },
      ];
    }),
    ...spaces.flatMap((space) => {
      if (!includesQuery(needle, space.name)) return [];
      return [
        {
          id: space.id,
          kind: "Space",
          title: space.name,
          detail: "",
          href: tasksUrlHelper.routing.buildBoardUrl(space.id),
        },
      ];
    }),
  ];
  return hits
    .toSorted((left, right) => rank(needle, left) - rank(needle, right))
    .slice(0, 20);
}

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timeoutId);
  }, [value, delayMs]);
  return debounced;
}

function includesQuery(needle: string, ...fields: string[]) {
  return fields.some((field) => field.toLowerCase().includes(needle));
}

function rank(needle: string, hit: SearchHit) {
  return hit.title.toLowerCase().startsWith(needle) ? 0 : 1;
}

const OVERLAY_EXIT_MS = 200;

const OVERLAY_MOTION =
  "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 duration-base ease-out-soft data-[state=closed]:ease-in-soft fill-mode-both motion-reduce:animate-none";

const PANEL_MOTION =
  "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95 duration-base ease-out-soft data-[state=closed]:ease-in-soft fill-mode-both motion-reduce:animate-none";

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

interface CloseHandle {
  requestClose: (() => void) | null;
}

interface PlatformSearchContextValue {
  query: string;
  setQuery: (query: string) => void;
  openSearch: () => void;
  close: () => void;
}

interface SearchHit {
  id: string;
  kind: string;
  title: string;
  detail: string;
  href: string;
}
