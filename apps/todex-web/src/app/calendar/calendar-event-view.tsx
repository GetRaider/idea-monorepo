"use client";

import { useState, type ReactNode } from "react";
import {
  AlignLeft,
  Clock,
  Gauge,
  Layers,
  ListChecks,
  Repeat,
  Trash2,
  Users,
} from "lucide-react";
import {
  Button,
  Checkbox,
  Popover,
  PopoverContent,
  PopoverTrigger,
  cn,
} from "@repo/ui";
import {
  formatTaskRecurrence,
  type CalendarEvent,
  type CalendarRsvpStatus,
  type TaskRecurrence,
} from "@repo/api/todex";

import { TaskRecurrencePicker } from "../planning/task-recurrence-picker";
import { deviceTimeZone, withAllDay } from "./calendar-datetime";
import { useCalendar, type CalendarComposer } from "./calendar-provider";
import { CalendarAutoscaleSection } from "./calendar-autoscale";
import {
  DetailRow,
  GHOST_FIELD,
  PanelIconButton,
  PanelSection,
  RsvpField,
  SegmentedTabs,
  SidePanel,
  SpaceField,
  TitleField,
  WhenEditor,
} from "./calendar-panel-ui";
import { TaskScopePicker } from "./calendar-task-scope";
import { CalendarWhenFields } from "./calendar-when";

export function CalendarEventView() {
  const {
    state: { selectedEvent, composer },
  } = useCalendar();
  if (composer)
    return <CreateEventEditor key={composerKey(composer)} draft={composer} />;
  if (!selectedEvent) return null;
  return <EventEditor key={selectedEvent.id} event={selectedEvent} />;
}

function EventEditor({ event }: { event: CalendarEvent }) {
  const {
    state: { occurrence, tasks, boards },
    actions: { closeEvent, updateEvent, editEvent, removeEvent },
  } = useCalendar();
  const locked = !event.organizerSelf;
  const repeating = Boolean(event.recurrence || event.rawRrule);
  const [fields, setFields] = useState<EventFields>(() => ({
    title: event.title,
    allDay: event.allDay,
    start: event.start,
    end: event.end,
    spaceId: event.spaceId,
    recurrence: event.recurrence,
    participants: event.participants.join(", "),
    description: event.description,
    taskScope: event.taskScope,
  }));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timeZone = event.timeZone || deviceTimeZone();
  const emails = parseEmails(fields.participants);
  const emailsValid = emails.every((email) => email.includes("@"));
  const dirty =
    fields.title.trim() !== event.title ||
    fields.allDay !== event.allDay ||
    fields.start !== event.start ||
    fields.end !== event.end ||
    fields.spaceId !== event.spaceId ||
    JSON.stringify(fields.recurrence) !== JSON.stringify(event.recurrence) ||
    fields.description !== event.description ||
    JSON.stringify(fields.taskScope) !== JSON.stringify(event.taskScope) ||
    emails.join(",") !== event.participants.join(",");
  const canSave = Boolean(
    !locked &&
      dirty &&
      fields.title.trim() &&
      Date.parse(fields.start) < Date.parse(fields.end) &&
      emailsValid,
  );

  function save() {
    if (!canSave) return;
    setError(null);
    setPending(true);
    void editEvent(event.id, occurrence ?? null, {
      title: fields.title.trim(),
      start: fields.start,
      end: fields.end,
      allDay: fields.allDay,
      spaceId: fields.spaceId,
      timeZone,
      ...(event.rawRrule ? {} : { recurrence: fields.recurrence }),
      description: fields.description,
      taskScope: fields.taskScope,
      participants: emails,
    })
      .catch(() => setError("Could not save the event"))
      .finally(() => setPending(false));
  }

  return (
    <SidePanel
      title={repeating ? "Repeating event" : "Event"}
      onClose={closeEvent}
      actions={
        locked ? null : (
          <DeleteButton
            repeating={repeating}
            canDeleteOne={Boolean(occurrence && repeating)}
            onDelete={(scope) =>
              void (scope === "instance"
                ? removeEvent(event.id, "instance", occurrence ?? undefined)
                : removeEvent(event.id, repeating ? "series" : undefined))
            }
          />
        )
      }
      footer={
        locked ? (
          <p className="text-xs text-muted-foreground">
            Only the organizer can edit this event.
          </p>
        ) : (
          <>
            {error ? (
              <p className="mr-auto text-xs text-destructive">{error}</p>
            ) : (
              <span className="mr-auto" />
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={closeEvent}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              variant="solid"
              disabled={!canSave || pending}
              onClick={save}
            >
              Save
            </Button>
          </>
        )
      }
    >
      <form
        className="flex flex-col"
        onSubmit={(submitEvent) => {
          submitEvent.preventDefault();
          save();
        }}
      >
        <EventFieldsBody
          fields={fields}
          locked={locked}
          rawRrule={event.rawRrule}
          boards={boards}
          tasks={tasks}
          emailsValid={emailsValid}
          rsvp={
            locked || event.rsvpStatus ? (
              <RsvpField value={event.rsvpStatus} onChange={saveRsvp} />
            ) : null
          }
          onChange={setFields}
        />
      </form>
      <PanelSection icon={Gauge} title="Autoscale">
        <CalendarAutoscaleSection event={event} />
      </PanelSection>
    </SidePanel>
  );

  function saveRsvp(status: CalendarRsvpStatus) {
    void updateEvent(event.id, {
      rsvpStatus: event.rsvpStatus === status ? null : status,
      ...(occurrence && repeating
        ? { scope: "instance", originalStart: occurrence }
        : {}),
    });
  }
}

function CreateEventEditor({ draft }: { draft: CalendarComposer }) {
  const {
    state: { tasks, boards },
    actions: { closeComposer, createEvent, updateTask },
  } = useCalendar();
  const [kind, setKind] = useState(draft.kind);
  const [taskId, setTaskId] = useState(draft.taskId);
  const [fields, setFields] = useState<EventFields>({
    title: draft.title,
    allDay: draft.allDay,
    start: draft.start,
    end: draft.end,
    spaceId: null,
    recurrence: null,
    participants: "",
    description: "",
    taskScope: [],
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timeZone = deviceTimeZone();
  const emails = parseEmails(fields.participants);
  const emailsValid = emails.every((email) => email.includes("@"));
  const canCreate =
    Date.parse(fields.start) < Date.parse(fields.end) &&
    emailsValid &&
    (kind === "event" ? fields.title.trim().length > 0 : Boolean(taskId));

  function create() {
    if (!canCreate) return;
    setError(null);
    setPending(true);
    const request =
      kind === "task"
        ? updateTask(taskId, { startAt: fields.start, endAt: fields.end })
        : createEvent({
            title: fields.title.trim(),
            start: fields.start,
            end: fields.end,
            allDay: fields.allDay,
            spaceId: fields.spaceId,
            timeZone,
            recurrence: fields.recurrence,
            description: fields.description,
            taskScope: fields.taskScope,
            participants: emails,
          });
    void request
      .then(() => closeComposer())
      .catch(() => setError("Could not create the event"))
      .finally(() => setPending(false));
  }

  return (
    <SidePanel
      header={
        <SegmentedTabs
          value={kind}
          options={[
            { value: "event", label: "Event" },
            { value: "task", label: "Task" },
          ]}
          onChange={setKind}
        />
      }
      onClose={closeComposer}
      footer={
        <>
          {error ? (
            <p className="mr-auto text-xs text-destructive">{error}</p>
          ) : (
            <span className="mr-auto" />
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={closeComposer}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            variant="solid"
            disabled={!canCreate || pending}
            onClick={create}
          >
            {kind === "task" ? "Schedule" : "Create"}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col"
        onSubmit={(submitEvent) => {
          submitEvent.preventDefault();
          create();
        }}
      >
        {kind === "event" ? (
          <EventFieldsBody
            autoFocus
            fields={fields}
            locked={false}
            rawRrule={null}
            boards={boards}
            tasks={tasks}
            emailsValid={emailsValid}
            onChange={setFields}
          />
        ) : (
          <div className="flex flex-col gap-3 px-4 py-4">
            <DetailRow icon={ListChecks} label="Task">
              <TaskScopePicker
                boards={boards}
                tasks={tasks}
                value={taskId ? [taskId] : []}
                selection="single"
                onChange={(taskIds) => setTaskId(taskIds[0] ?? "")}
              />
            </DetailRow>
            <WhenRow
              fields={fields}
              locked={false}
              onChange={(change) =>
                setFields((current) => ({ ...current, ...change }))
              }
            />
          </div>
        )}
      </form>
    </SidePanel>
  );
}

/** Title and icon rows shared by the new-event and event panels. */
function EventFieldsBody({
  fields,
  locked,
  rawRrule,
  boards,
  tasks,
  emailsValid,
  rsvp,
  autoFocus,
  onChange,
}: {
  fields: EventFields;
  locked: boolean;
  rawRrule: string | null;
  boards: Parameters<typeof TaskScopePicker>[0]["boards"];
  tasks: Parameters<typeof TaskScopePicker>[0]["tasks"];
  emailsValid: boolean;
  rsvp?: ReactNode;
  autoFocus?: boolean;
  onChange: (update: (current: EventFields) => EventFields) => void;
}) {
  function set(change: Partial<EventFields>) {
    onChange((current) => ({ ...current, ...change }));
  }

  return (
    <div className="flex flex-col gap-3 px-4 py-4">
      <div className="-mx-2">
        <TitleField
          value={fields.title}
          disabled={locked}
          autoFocus={autoFocus}
          onChange={(title) => set({ title })}
        />
      </div>
      {rsvp}
      <WhenRow fields={fields} locked={locked} onChange={set} />
      <DetailRow icon={Repeat} label="Repeat">
        {locked || rawRrule ? (
          <span className="px-2 py-1.5 text-sm text-muted-foreground">
            {rawRrule
              ? "Custom repeat from Google Calendar"
              : fields.recurrence
                ? formatTaskRecurrence(fields.recurrence)
                : "Doesn't repeat"}
          </span>
        ) : (
          <div className="px-2">
            <TaskRecurrencePicker
              recurrence={fields.recurrence}
              scheduleDate={fields.start}
              dueDate={null}
              detail=""
              onChange={(recurrence) => set({ recurrence })}
            />
          </div>
        )}
      </DetailRow>
      <DetailRow icon={Layers} label="Space">
        <SpaceField
          boards={boards}
          spaceId={fields.spaceId}
          disabled={locked}
          requireSpace={fields.taskScope.length > 0}
          onChange={(spaceId) => {
            if (fields.taskScope.length > 0 && spaceId !== fields.spaceId) {
              if (!window.confirm("Changing space clears the selected tasks."))
                return;
              set({ spaceId, taskScope: [] });
              return;
            }
            set({ spaceId });
          }}
        />
      </DetailRow>
      <DetailRow icon={Users} label="Guests">
        <input
          value={fields.participants}
          disabled={locked}
          aria-label="Guests"
          placeholder="Add guests by email"
          className={cn(GHOST_FIELD, !emailsValid && "text-destructive")}
          onChange={(input) => set({ participants: input.target.value })}
        />
        {emailsValid ? null : (
          <p className="px-2 text-xs text-destructive">
            Separate guest emails with commas.
          </p>
        )}
      </DetailRow>
      <DetailRow icon={ListChecks} label="Tasks">
        <TaskScopePicker
          boards={boards}
          tasks={tasks}
          value={fields.taskScope}
          selection="multiple"
          spaceId={fields.spaceId}
          disabled={locked}
          onChange={(taskScope) => set({ taskScope })}
        />
      </DetailRow>
      <DetailRow icon={AlignLeft} label="Description">
        <textarea
          value={fields.description}
          disabled={locked}
          aria-label="Description"
          placeholder="Add description"
          rows={3}
          className={cn(GHOST_FIELD, "h-auto min-h-16 resize-y py-1.5")}
          onChange={(input) => set({ description: input.target.value })}
        />
      </DetailRow>
    </div>
  );
}

/** Date and times; multi-day ranges get separate start and end pickers. */
function WhenRow({
  fields,
  locked,
  onChange,
}: {
  fields: EventFields;
  locked: boolean;
  onChange: (change: Partial<EventFields>) => void;
}) {
  const spansDays =
    fields.allDay ||
    Date.parse(fields.end) - Date.parse(fields.start) >= 24 * 60 * 60_000;

  return (
    <DetailRow icon={Clock} label="When">
      {spansDays ? (
        <div className="flex flex-col gap-2 px-2">
          <CalendarWhenFields
            allDay={fields.allDay}
            start={fields.start}
            end={fields.end}
            disabled={locked}
            onStart={(start) => onChange({ start })}
            onEnd={(end) => onChange({ end })}
          />
        </div>
      ) : (
        <WhenEditor
          start={fields.start}
          end={fields.end}
          allDay={false}
          disabled={locked}
          onChange={onChange}
        />
      )}
      <label className="flex items-center gap-2 px-2 py-1 text-sm text-muted-foreground">
        <Checkbox
          checked={fields.allDay}
          disabled={locked}
          onCheckedChange={(checked) =>
            onChange({
              allDay: checked === true,
              ...withAllDay(fields.start, fields.end, checked === true),
            })
          }
        />
        All day
      </label>
    </DetailRow>
  );
}

/** Trash icon; for a repeating event it asks whether to delete one or all. */
function DeleteButton({
  repeating,
  canDeleteOne,
  onDelete,
}: {
  repeating: boolean;
  canDeleteOne: boolean;
  onDelete: (scope: "instance" | "all") => void;
}) {
  const [open, setOpen] = useState(false);
  if (!repeating) {
    return (
      <PanelIconButton
        label="Delete event"
        tone="danger"
        onClick={() => onDelete("all")}
      >
        <Trash2 size={16} />
      </PanelIconButton>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Delete event"
          title="Delete event"
          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-destructive"
        >
          <Trash2 size={16} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-52 flex-col gap-1 p-1">
        {canDeleteOne ? (
          <button
            type="button"
            className="rounded-md px-3 py-2 text-left text-sm hover:bg-accent"
            onClick={() => {
              setOpen(false);
              onDelete("instance");
            }}
          >
            Delete this event
          </button>
        ) : null}
        <button
          type="button"
          className="rounded-md px-3 py-2 text-left text-sm text-destructive hover:bg-accent"
          onClick={() => {
            setOpen(false);
            onDelete("all");
          }}
        >
          Delete all events
        </button>
      </PopoverContent>
    </Popover>
  );
}

function parseEmails(text: string) {
  return text
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);
}

function composerKey(draft: CalendarComposer) {
  return `${draft.kind}:${draft.start}:${draft.end}:${draft.taskId}:${draft.title}`;
}

interface EventFields {
  title: string;
  allDay: boolean;
  start: string;
  end: string;
  spaceId: string | null;
  recurrence: TaskRecurrence | null;
  participants: string;
  description: string;
  taskScope: string[];
}
