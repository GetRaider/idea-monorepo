"use client";

import {
  createContext,
  use,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type MutableRefObject,
} from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DocType,
  TaskPriority,
  TaskStatus,
  parseEstimation,
} from "@repo/api/todex";
import type { Task } from "@repo/api/todex";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from "@repo/ui";
import { usePresence } from "@repo/ui/lib/use-presence";

import { toast } from "@lib/toast";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";
import { todexClient } from "@lib/todex-client";

import {
  deviceTimeZone,
  fromInputValue,
  toInputValue,
} from "../app/calendar/calendar-datetime";
import { PriorityGlyph, StatusGlyph } from "../app/planning/task-board.ui";
import { DatePicker, EstimatePicker } from "../app/planning/task-pickers";
import {
  INBOX_BOARD_NAME,
  STATUS_LABEL,
  STATUS_ORDER,
} from "../app/planning/task-helpers";

import { createTaskBody } from "./create-task-body";
import {
  CalendarIcon,
  ChevronIcon,
  LayersIcon,
  GoalIcon,
  KnowledgeIcon,
  PlusIcon,
  TasksIcon,
} from "./icons";
import { SpaceSwatch } from "./space-swatch";

export function CreateMenuProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<CloseHandle>({ requestClose: null });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !event.metaKey) return;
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
    <CreateMenuContext.Provider value={() => setOpen(true)}>
      {children}
      {open ? (
        <CreatePalette closeRef={closeRef} onClose={() => setOpen(false)} />
      ) : null}
    </CreateMenuContext.Provider>
  );
}

export function useOpenCreateMenu() {
  const openMenu = use(CreateMenuContext);
  if (!openMenu) {
    throw new Error("useOpenCreateMenu must be used within CreateMenuProvider");
  }
  return openMenu;
}

export function CreateMenu() {
  const openMenu = useOpenCreateMenu();

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label="Create"
          onClick={openMenu}
          className="primary-noise ml-1.5 flex size-[30px] shrink-0 items-center justify-center rounded-[10px] bg-[#e9e9ea] text-[#0b0b0c] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.55),inset_0_-1px_0_rgba(0,0,0,0.08)] transition-colors hover:bg-[#f3f3f4]"
        >
          <PlusIcon size={20} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="flex items-center gap-1.5">
        Create
        <kbd className="rounded border border-white/20 px-1 font-sans text-[10px] leading-none">
          ⌘K
        </kbd>
      </TooltipContent>
    </Tooltip>
  );
}

function CreatePalette({
  closeRef,
  onClose,
}: {
  closeRef: MutableRefObject<CloseHandle>;
  onClose: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const nameRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<CreateKind>("task");
  const [name, setName] = useState("");
  const [estimationText, setEstimationText] = useState("");
  const [estimationError, setEstimationError] = useState<string | null>(null);
  const [status, setStatus] = useState<Task["status"]>(TaskStatus.TODO);
  const [priority, setPriority] = useState<Task["priority"]>(
    TaskPriority.MEDIUM,
  );
  const [scheduleDate, setScheduleDate] = useState("");
  const [spaceId, setBoardId] = useState("");
  const [sectionId, setAreaId] = useState("");
  const [epicId, setEpicId] = useState("");
  const [eventStart, setEventStart] = useState(defaultEventRange().start);
  const [eventEnd, setEventEnd] = useState(defaultEventRange().end);
  const boardsQuery = useQuery({
    queryKey: ["boards"],
    queryFn: () => todexClient.spaces.list(),
    enabled: kind !== "event",
  });
  const boards = boardsQuery.data ?? [];
  const inboxBoard = boards.find((board) => board.isInbox);
  const resolvedBoardId = spaceId || inboxBoard?.id || "";
  const boardQuery = useQuery({
    queryKey: ["board", resolvedBoardId],
    queryFn: () => todexClient.spaces.get(resolvedBoardId),
    enabled: (kind === "task" || kind === "epic") && Boolean(resolvedBoardId),
  });
  const areas = boardQuery.data?.sections ?? [];
  const epicsQuery = useQuery({
    queryKey: ["epics", resolvedBoardId],
    queryFn: () => todexClient.epics.list(resolvedBoardId),
    enabled: kind === "task" && Boolean(resolvedBoardId),
  });
  const epics = epicsQuery.data ?? [];
  const selectedArea = areas.find((area) => area.id === sectionId) ?? null;
  const presence = usePresence({ onExited: onClose, exitMs: OVERLAY_EXIT_MS });
  const kindLabel = KINDS.find((option) => option.id === kind)?.label ?? "Task";
  const KindIcon =
    KINDS.find((option) => option.id === kind)?.icon ?? TasksIcon;
  const selectedBoard = boards.find((board) => board.id === resolvedBoardId);
  const boardLabel = selectedBoard?.name ?? INBOX_BOARD_NAME;

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  useEffect(() => {
    const handle = closeRef.current;
    handle.requestClose = presence.requestClose;
    return () => {
      handle.requestClose = null;
    };
  }, [closeRef, presence.requestClose]);

  useEffect(() => {
    setAreaId("");
    setEpicId("");
  }, [resolvedBoardId]);

  useEffect(() => {
    if (kind !== "epic" || sectionId || areas.length === 0) return;
    const fallback = areas.find((area) => area.isDefault) ?? areas[0];
    if (fallback) setAreaId(fallback.id);
  }, [areas, kind, sectionId]);

  const createTask = useMutation({
    mutationFn: (estimation: number) =>
      todexClient.tasks.create(
        createTaskBody({
          spaceId: resolvedBoardId,
          name,
          estimation,
          status,
          priority,
          scheduleDate,
          sectionId: selectedArea?.id ?? null,
          epicId: epicId || null,
        }),
      ),
    onSuccess: async (task) => {
      void queryClient.invalidateQueries({ queryKey: ["calendar-tasks"] });
      await queryClient.invalidateQueries({ queryKey: ["tasks"] });
      const board = boards.find((item) => item.id === resolvedBoardId);
      router.push(
        board
          ? tasksUrlHelper.routing.buildBoardUrl(board.id, task.taskKey)
          : "/planning",
      );
      presence.requestClose();
    },
    onError: () => toast.error("Could not create the task"),
  });
  const createGoal = useMutation({
    mutationFn: () => {
      if (!resolvedBoardId) throw new Error("Choose a space");
      return todexClient.docs.create({
        type: DocType.GOAL,
        title: name.trim(),
        spaceId: resolvedBoardId,
      });
    },
    onSuccess: async (goal) => {
      await queryClient.invalidateQueries({ queryKey: ["docs"] });
      router.push(`/planning/goals/${goal.id}`);
      presence.requestClose();
    },
    onError: () => toast.error("Could not create the goal"),
  });
  const createDoc = useMutation({
    mutationFn: () => {
      if (!resolvedBoardId) throw new Error("Choose a space");
      return todexClient.docs.create({
        type: DocType.COMMON,
        title: name.trim(),
        spaceId: resolvedBoardId,
        folderId: null,
      });
    },
    onSuccess: async (doc) => {
      await queryClient.invalidateQueries({ queryKey: ["docs"] });
      router.push(`/knowledge/${doc.id}`);
      presence.requestClose();
    },
    onError: () => toast.error("Could not create the doc"),
  });
  const createEvent = useMutation({
    mutationFn: () => {
      const start = fromInputValue(eventStart, false);
      const end = fromInputValue(eventEnd, false);
      if (!start || !end) throw new Error("Invalid time");
      return todexClient.calendar.events.create({
        title: name.trim(),
        start,
        end,
        allDay: false,
        timeZone: deviceTimeZone(),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
      router.push("/calendar");
      presence.requestClose();
    },
    onError: () => toast.error("Could not create the event"),
  });
  const createEpic = useMutation({
    mutationFn: () =>
      todexClient.epics.create(resolvedBoardId, {
        name: name.trim(),
        ...(selectedArea ? { sectionId: selectedArea.id } : {}),
      }),
    onSuccess: async (epic) => {
      await queryClient.invalidateQueries({
        queryKey: ["epics", resolvedBoardId],
      });
      const space = boards.find((item) => item.id === resolvedBoardId);
      if (space) {
        router.push(tasksUrlHelper.routing.buildEpicUrl(space.id, epic.id));
      }
      presence.requestClose();
    },
    onError: () => toast.error("Could not create the epic"),
  });
  const pending =
    createTask.isPending ||
    createGoal.isPending ||
    createDoc.isPending ||
    createEvent.isPending ||
    createEpic.isPending;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (kind === "task") {
      const estimation = parseEstimation(estimationText);
      if (estimationText.trim() && estimation === null) {
        setEstimationError("Use 1h, 30m, or 2d");
        return;
      }
      if (estimation == null || estimation <= 0) {
        setEstimationError("Estimate is required");
        return;
      }
      setEstimationError(null);
      if (!name.trim() || !resolvedBoardId) return;
      createTask.mutate(estimation);
      return;
    }
    if (kind === "goal") {
      if (!name.trim()) return;
      createGoal.mutate();
      return;
    }
    if (kind === "doc") {
      if (!name.trim()) return;
      createDoc.mutate();
      return;
    }
    if (kind === "epic") {
      if (!name.trim() || !resolvedBoardId) return;
      createEpic.mutate();
      return;
    }
    const start = fromInputValue(eventStart, false);
    const end = fromInputValue(eventEnd, false);
    if (!name.trim() || !start || !end || Date.parse(start) >= Date.parse(end))
      return;
    createEvent.mutate();
  }

  const eventRangeInvalid = (() => {
    const start = fromInputValue(eventStart, false);
    const end = fromInputValue(eventEnd, false);
    if (!start || !end) return true;
    return Date.parse(start) >= Date.parse(end);
  })();
  const canSubmit = createReady(kind, {
    name,
    resolvedBoardId,
    boardsLoading: boardsQuery.isLoading,
    eventRangeInvalid,
  });

  return (
    <div
      data-state={presence.state}
      className={cn(
        "fixed inset-0 z-[4000] flex items-start justify-center bg-black/50 px-3 pb-3 pt-[16vh]",
        OVERLAY_MOTION,
      )}
      onMouseDown={presence.requestClose}
    >
      <form
        ref={presence.ref}
        data-state={presence.state}
        role="dialog"
        aria-label="Create"
        className={cn(
          "w-full max-w-[780px] rounded-2xl border border-[#26262b] bg-[#0b0b0d] px-1.5 pb-1.5 text-[13px] text-popover-foreground shadow-[0_30px_80px_rgba(0,0,0,0.8)]",
          PANEL_MOTION,
        )}
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === "Escape") presence.requestClose();
        }}
        onSubmit={submit}
      >
        <div className="flex items-center gap-2.5 px-1.5 py-2.5">
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex h-8 shrink-0 items-center gap-[7px] rounded-[9px] border border-white/[0.07] bg-white/[0.03] px-2.5 text-[13px] outline-none hover:border-[#3a3a40] focus-visible:border-[#3a3a40]">
              <KindIcon size={14} className="text-muted-foreground" />
              {kindLabel}
              <ChevronIcon
                size={12}
                className="rotate-90 text-muted-foreground"
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="z-[6000]">
              {KINDS.map((option) => (
                <DropdownMenuItem
                  key={option.id}
                  onSelect={() => setKind(option.id)}
                >
                  <option.icon size={14} />
                  {option.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <input
            ref={nameRef}
            value={name}
            aria-label={PLACEHOLDERS[kind]}
            placeholder={PLACEHOLDERS[kind]}
            className="min-w-0 flex-1 bg-transparent text-[17px] font-medium text-foreground outline-none placeholder:text-[#5b5b62]"
            onChange={(event) => setName(event.target.value)}
          />
          <Button
            type="submit"
            size="sm"
            className="h-8 px-3.5"
            loading={pending}
            disabled={!canSubmit}
          >
            Create
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 px-1.5 pb-1.5">
          {kind !== "event" ? (
            <PropertyMenu
              label={
                <>
                  {selectedBoard ? (
                    <SpaceSwatch color={selectedBoard.color} />
                  ) : null}
                  {boardLabel}
                </>
              }
              menuLabel="Space"
              isSet
            >
              {boards.map((board) => (
                <DropdownMenuItem
                  key={board.id}
                  onSelect={() => setBoardId(board.id)}
                >
                  <SpaceSwatch color={board.color} />
                  {board.name}
                </DropdownMenuItem>
              ))}
            </PropertyMenu>
          ) : null}
          {kind === "epic" && areas.length > 0 ? (
            <PropertyMenu
              label={selectedArea?.name ?? "Section"}
              menuLabel="Section"
              isSet
            >
              {areas.map((area) => (
                <DropdownMenuItem
                  key={area.id}
                  onSelect={() => setAreaId(area.id)}
                >
                  {area.name}
                </DropdownMenuItem>
              ))}
            </PropertyMenu>
          ) : null}
          {kind === "task" ? (
            <>
              <PropertyMenu
                label={
                  <>
                    <StatusGlyph status={status} />
                    {STATUS_LABEL[status]}
                  </>
                }
                menuLabel="Status"
                isSet
              >
                {STATUS_ORDER.map((option) => (
                  <DropdownMenuItem
                    key={option}
                    onSelect={() => setStatus(option)}
                  >
                    <StatusGlyph status={option} />
                    {STATUS_LABEL[option]}
                  </DropdownMenuItem>
                ))}
              </PropertyMenu>
              <PropertyMenu
                menuLabel="Priority"
                label={
                  <>
                    <PriorityGlyph priority={priority} />
                    {PRIORITY_LABEL[priority]}
                  </>
                }
                isSet
              >
                {PRIORITY_OPTIONS.map((option) => (
                  <DropdownMenuItem
                    key={option}
                    onSelect={() => setPriority(option)}
                  >
                    <PriorityGlyph priority={option} />
                    {PRIORITY_LABEL[option]}
                  </DropdownMenuItem>
                ))}
              </PropertyMenu>
              <EstimatePicker
                triggerClassName={paletteChipClassName}
                value={estimationText}
                onChange={(next) => {
                  setEstimationText(next);
                  setEstimationError(null);
                }}
              />
              <DatePicker
                emptyLabel="Schedule"
                triggerClassName={paletteChipClassName}
                value={scheduleDate}
                onChange={setScheduleDate}
              />
              {areas.length > 0 ? (
                <PropertyMenu
                  label={selectedArea?.name ?? "Section"}
                  menuLabel="Section"
                  isSet={selectedArea !== null}
                >
                  <DropdownMenuItem onSelect={() => setAreaId("")}>
                    None
                  </DropdownMenuItem>
                  {areas.map((area) => (
                    <DropdownMenuItem
                      key={area.id}
                      onSelect={() => setAreaId(area.id)}
                    >
                      {area.name}
                    </DropdownMenuItem>
                  ))}
                </PropertyMenu>
              ) : null}
              <PropertyMenu
                label={epics.find((epic) => epic.id === epicId)?.name ?? "Epic"}
                menuLabel="Epic"
                isSet={epicId !== ""}
              >
                <DropdownMenuItem onSelect={() => setEpicId("")}>
                  None
                </DropdownMenuItem>
                {epics.map((epic) => (
                  <DropdownMenuItem
                    key={epic.id}
                    onSelect={() => setEpicId(epic.id)}
                  >
                    {epic.name}
                  </DropdownMenuItem>
                ))}
              </PropertyMenu>
            </>
          ) : null}
          {kind === "event" ? (
            <>
              <Input
                type="datetime-local"
                aria-label="Starts"
                value={eventStart}
                className="h-7 w-auto rounded-lg px-2.5 text-xs [color-scheme:dark]"
                onChange={(event) => setEventStart(event.target.value)}
              />
              <Input
                type="datetime-local"
                aria-label="Ends"
                value={eventEnd}
                className="h-7 w-auto rounded-lg px-2.5 text-xs [color-scheme:dark]"
                onChange={(event) => setEventEnd(event.target.value)}
              />
            </>
          ) : null}
        </div>
        {estimationError ? (
          <p className="px-4 pb-3 text-xs text-destructive">
            {estimationError}
          </p>
        ) : null}
        {kind !== "event" && boardsQuery.isError && boards.length === 0 ? (
          <p className="px-4 pb-3 text-xs text-destructive">
            Could not load spaces.
          </p>
        ) : null}
        {kind === "event" && eventRangeInvalid ? (
          <p className="px-4 pb-3 text-xs text-destructive">
            End must be after start.
          </p>
        ) : null}
        <div className="flex items-center gap-3.5 px-2 pb-1 pt-2 text-[11.5px] text-[#6f6f76]">
          <span className="flex items-center gap-1.5">
            <kbd className="font-sans">↵</kbd> create
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="font-sans">esc</kbd> close
          </span>
        </div>
      </form>
    </div>
  );
}

function PropertyMenu({
  label,
  menuLabel,
  isSet = false,
  children,
}: PropertyMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={menuLabel}
          className={cn(
            paletteChipClassName,
            isSet ? "bg-white/[0.03] text-foreground" : "text-muted-foreground",
          )}
        >
          {label}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="z-[6000] max-h-80 overflow-y-auto"
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function createReady(
  kind: CreateKind,
  input: {
    name: string;
    resolvedBoardId: string;
    boardsLoading: boolean;
    eventRangeInvalid: boolean;
  },
) {
  if (kind !== "event") {
    return Boolean(
      input.name.trim() && input.resolvedBoardId && !input.boardsLoading,
    );
  }
  return Boolean(input.name.trim()) && !input.eventRangeInvalid;
}

function defaultEventRange() {
  const start = nextHalfHour(new Date());
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return {
    start: toInputValue(start.toISOString(), false),
    end: toInputValue(end.toISOString(), false),
  };
}

function nextHalfHour(now: Date) {
  const start = new Date(now);
  start.setSeconds(0, 0);
  const minutes = start.getMinutes();
  const remainder = minutes % 30;
  if (remainder !== 0) start.setMinutes(minutes + (30 - remainder));
  return start;
}

const KINDS = [
  { id: "task", label: "Task", icon: TasksIcon },
  { id: "goal", label: "Goal", icon: GoalIcon },
  { id: "doc", label: "Doc", icon: KnowledgeIcon },
  { id: "event", label: "Event", icon: CalendarIcon },
  { id: "epic", label: "Epic", icon: LayersIcon },
] as const;

const PLACEHOLDERS: Record<CreateKind, string> = {
  task: "Task name",
  goal: "Goal title",
  doc: "Doc title",
  event: "Event name",
  epic: "Epic name",
};

const PRIORITY_OPTIONS = [
  TaskPriority.LOW,
  TaskPriority.MEDIUM,
  TaskPriority.HIGH,
  TaskPriority.CRITICAL,
] as const;

const PRIORITY_LABEL: Record<Task["priority"], string> = {
  [TaskPriority.LOW]: "Low",
  [TaskPriority.MEDIUM]: "Medium",
  [TaskPriority.HIGH]: "High",
  [TaskPriority.CRITICAL]: "Critical",
};

const paletteChipClassName =
  "inline-flex h-7 max-w-60 shrink-0 items-center gap-1.5 truncate rounded-lg border border-[#2a2a2f] px-2.5 py-0 text-[12.5px] outline-none hover:border-[#3a3a40] hover:text-foreground focus-visible:border-[#3a3a40]";

const OVERLAY_EXIT_MS = 200;

const OVERLAY_MOTION =
  "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 duration-base ease-out-soft data-[state=closed]:ease-in-soft fill-mode-both motion-reduce:animate-none";

const PANEL_MOTION =
  "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95 duration-base ease-out-soft data-[state=closed]:ease-in-soft fill-mode-both motion-reduce:animate-none";

const CreateMenuContext = createContext<(() => void) | null>(null);

interface CloseHandle {
  requestClose: (() => void) | null;
}

type CreateKind = (typeof KINDS)[number]["id"];

interface PropertyMenuProps {
  label: ReactNode;
  menuLabel: string;
  isSet?: boolean;
  children: ReactNode;
}
