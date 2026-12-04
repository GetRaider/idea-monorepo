"use client";

import { useState, type ReactNode } from "react";
import {
  CalendarDays,
  Hourglass,
  Clock,
  Layers,
  Link2,
  MoveHorizontal,
  RefreshCw,
  Sun,
  Users,
  X,
} from "lucide-react";
import { Button, Popover, PopoverContent, PopoverTrigger } from "@repo/ui";
import type {
  AutoscaleMode,
  CalendarEvent,
  CalendarRsvpStatus,
  TaskRecurrence,
} from "@repo/api/todex";

import { CalendarAutoscaleRows } from "./calendar-autoscale";
import { deviceTimeZone, withAllDay } from "./calendar-datetime";
import { defaultTaskSpace } from "./calendar-draft";
import {
  AutoscaleSelect,
  DateTimeValue,
  EVENT_PANEL_ASIDE,
  InlineText,
  LabelRow,
  DeleteEventButton,
  RepeatValue,
  RsvpField,
  SegmentedTabs,
  SidePanel,
  SpaceSelect,
  Switch,
  TitleField,
  TravelValue,
} from "./calendar-panel-ui";
import { useCalendar, type CalendarComposer } from "./calendar-provider";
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

  function saveRsvp(status: CalendarRsvpStatus) {
    void updateEvent(event.id, {
      rsvpStatus: event.rsvpStatus === status ? null : status,
      ...(occurrence && repeating
        ? { scope: "instance", originalStart: occurrence }
        : {}),
    });
  }

  return (
    <SidePanel
      className={EVENT_PANEL_ASIDE}
      header={
        <TitleField
          value={fields.title}
          placeholder="Event title"
          disabled={locked}
          onChange={(title) => setFields((current) => ({ ...current, title }))}
        />
      }
      onClose={closeEvent}
      actions={
        locked ? null : (
          <DeleteEventButton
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
          <p className="mr-auto text-xs text-muted-foreground">
            Only the organizer can edit this event.
          </p>
        ) : (
          <>
            {error ? (
              <p className="mr-auto text-xs text-destructive">{error}</p>
            ) : null}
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
      <EventForm
        fields={fields}
        locked={locked}
        onSubmit={save}
        onChange={setFields}
        top={
          locked || event.rsvpStatus ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              Going?
              <RsvpField value={event.rsvpStatus} onChange={saveRsvp} />
            </div>
          ) : null
        }
      >
        <SpaceRow
          fields={fields}
          boards={boards}
          locked={locked}
          onChange={setFields}
        />
        <TimeRows fields={fields} locked={locked} onChange={setFields} />
        <LabelRow icon={RefreshCw} label="Repeat">
          <RepeatValue
            recurrence={fields.recurrence}
            start={fields.start}
            disabled={locked}
            readOnlyLabel={event.rawRrule ? "Custom (Google Calendar)" : null}
            onChange={(recurrence) =>
              setFields((current) => ({ ...current, recurrence }))
            }
          />
        </LabelRow>
        <CalendarAutoscaleRows event={event} locked={locked} />
        <EventPeopleRows
          fields={fields}
          locked={locked}
          tasks={tasks}
          boards={boards}
          emailsValid={emailsValid}
          onChange={setFields}
        />
      </EventForm>
    </SidePanel>
  );
}

function CreateEventEditor({ draft }: { draft: CalendarComposer }) {
  const {
    state: { tasks, boards },
    actions: { closeComposer, createEvent, createTask },
  } = useCalendar();
  const [kind, setKind] = useState(draft.kind);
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
  const [taskSpaceId, setTaskSpaceId] = useState<string | null>(() =>
    defaultTaskSpace(boards),
  );
  const [autoscaleMode, setAutoscaleMode] = useState<AutoscaleMode | null>(
    null,
  );
  const [buffers, setBuffers] = useState({
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 0,
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isTask = kind === "task";
  const timeZone = deviceTimeZone();
  const emails = parseEmails(fields.participants);
  const emailsValid = emails.every((email) => email.includes("@"));
  const canCreate =
    Date.parse(fields.start) < Date.parse(fields.end) &&
    fields.title.trim().length > 0 &&
    (isTask ? Boolean(taskSpaceId) : emailsValid);

  function create() {
    if (!canCreate) return;
    setError(null);
    setPending(true);
    const request =
      isTask && taskSpaceId
        ? createTask({
            spaceId: taskSpaceId,
            title: fields.title.trim(),
            startAt: fields.start,
            endAt: fields.end,
            description: fields.description,
            recurrence: fields.recurrence,
          })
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
            ...(autoscaleMode ? { autoscaleMode } : {}),
            ...buffers,
          });
    void request
      .then(() => closeComposer())
      .catch(() =>
        setError(
          isTask ? "Could not create the task" : "Could not create the event",
        ),
      )
      .finally(() => setPending(false));
  }

  return (
    <SidePanel
      className={EVENT_PANEL_ASIDE}
      header={
        <TitleField
          autoFocus
          value={fields.title}
          placeholder={isTask ? "Task title" : "Event title"}
          onChange={(title) => setFields((current) => ({ ...current, title }))}
        />
      }
      actions={
        <SegmentedTabs
          value={kind}
          options={[
            { value: "task", label: "Task" },
            { value: "event", label: "Event" },
          ]}
          onChange={setKind}
        />
      }
      onClose={closeComposer}
      footer={
        <>
          {error ? (
            <p className="mr-auto text-xs text-destructive">{error}</p>
          ) : null}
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
            Create
          </Button>
        </>
      }
    >
      <EventForm
        fields={fields}
        locked={false}
        onSubmit={create}
        onChange={setFields}
      >
        {isTask ? (
          <LabelRow icon={Layers} label="Space">
            <SpaceSelect
              boards={boards}
              spaceId={taskSpaceId}
              requireSpace
              onChange={setTaskSpaceId}
            />
          </LabelRow>
        ) : (
          <SpaceRow
            fields={fields}
            boards={boards}
            locked={false}
            onChange={setFields}
          />
        )}
        <TimeRows
          fields={fields}
          locked={false}
          allowAllDay={!isTask}
          onChange={setFields}
        />
        <LabelRow icon={RefreshCw} label="Repeat">
          <RepeatValue
            recurrence={fields.recurrence}
            start={fields.start}
            onChange={(recurrence) =>
              setFields((current) => ({ ...current, recurrence }))
            }
          />
        </LabelRow>
        {isTask ? null : (
          <>
            <LabelRow icon={MoveHorizontal} label="Autoscale">
              <AutoscaleSelect
                value={autoscaleMode}
                onChange={setAutoscaleMode}
              />
            </LabelRow>
            <LabelRow icon={Hourglass} label="Buffer">
              <TravelValue
                before={buffers.bufferBeforeMinutes}
                after={buffers.bufferAfterMinutes}
                onChange={(change) =>
                  setBuffers((current) => ({ ...current, ...change }))
                }
              />
            </LabelRow>
            <EventPeopleRows
              fields={fields}
              locked={false}
              tasks={tasks}
              boards={boards}
              emailsValid={emailsValid}
              onChange={setFields}
            />
          </>
        )}
      </EventForm>
    </SidePanel>
  );
}

/** Title, the detail rows, then the description filling the rest of the panel. */
function EventForm({
  fields,
  locked,
  top,
  onSubmit,
  onChange,
  children,
}: {
  fields: EventFields;
  locked: boolean;
  top?: ReactNode;
  onSubmit: () => void;
  onChange: FieldsSetter;
  children: ReactNode;
}) {
  return (
    <form
      className="flex min-h-full flex-1 flex-col"
      onSubmit={(submitEvent) => {
        submitEvent.preventDefault();
        onSubmit();
      }}
    >
      {top ? <div className="px-5 pt-3">{top}</div> : null}
      <div className="flex flex-col gap-0.5 px-5 py-3">{children}</div>
      <textarea
        value={fields.description}
        disabled={locked}
        aria-label="Description"
        placeholder="Add description..."
        className="min-h-40 flex-1 resize-none border-t border-border bg-transparent px-5 py-4 text-sm text-foreground outline-none placeholder:text-muted-foreground"
        onChange={(input) =>
          onChange((current) => ({
            ...current,
            description: input.target.value,
          }))
        }
      />
    </form>
  );
}

function SpaceRow({
  fields,
  boards,
  locked,
  onChange,
}: {
  fields: EventFields;
  boards: { id: string; name: string; color?: string | null }[];
  locked: boolean;
  onChange: FieldsSetter;
}) {
  return (
    <LabelRow icon={Layers} label="Space">
      <SpaceSelect
        boards={boards}
        spaceId={fields.spaceId}
        disabled={locked}
        requireSpace={fields.taskScope.length > 0}
        onChange={(spaceId) => {
          if (fields.taskScope.length > 0 && spaceId !== fields.spaceId) {
            if (!window.confirm("Changing space clears the linked tasks."))
              return;
            onChange((current) => ({ ...current, spaceId, taskScope: [] }));
            return;
          }
          onChange((current) => ({ ...current, spaceId }));
        }}
      />
    </LabelRow>
  );
}

/** Date and Time rows (like the quick card), plus the All day switch. */
function TimeRows({
  fields,
  locked,
  allowAllDay = true,
  onChange,
}: {
  fields: EventFields;
  locked: boolean;
  allowAllDay?: boolean;
  onChange: FieldsSetter;
}) {
  const spansDays =
    fields.allDay ||
    Date.parse(fields.end) - Date.parse(fields.start) >= 24 * 60 * 60_000;

  return (
    <>
      {spansDays ? null : (
        <LabelRow icon={CalendarDays} label="Date">
          <DateTimeValue
            part="date"
            start={fields.start}
            end={fields.end}
            allDay={false}
            disabled={locked}
            onChange={(range) =>
              onChange((current) => ({ ...current, ...range }))
            }
          />
        </LabelRow>
      )}
      <LabelRow icon={Clock} label="Time">
        {spansDays ? (
          <div className="flex flex-col gap-1 px-1.5 py-1">
            <CalendarWhenFields
              allDay={fields.allDay}
              start={fields.start}
              end={fields.end}
              disabled={locked}
              onStart={(start) =>
                onChange((current) => ({ ...current, start }))
              }
              onEnd={(end) => onChange((current) => ({ ...current, end }))}
            />
          </div>
        ) : (
          <DateTimeValue
            part="time"
            showDuration
            start={fields.start}
            end={fields.end}
            allDay={false}
            disabled={locked}
            onChange={(range) =>
              onChange((current) => ({ ...current, ...range }))
            }
          />
        )}
      </LabelRow>
      {allowAllDay ? (
        <LabelRow icon={Sun} label="All day">
          <Switch
            label="All day"
            checked={fields.allDay}
            disabled={locked}
            onChange={(allDay) =>
              onChange((current) => ({
                ...current,
                allDay,
                ...withAllDay(current.start, current.end, allDay),
              }))
            }
          />
        </LabelRow>
      ) : null}
    </>
  );
}

function EventPeopleRows({
  fields,
  locked,
  tasks,
  boards,
  emailsValid,
  onChange,
}: {
  fields: EventFields;
  locked: boolean;
  tasks: Parameters<typeof TaskScopePicker>[0]["tasks"];
  boards: Parameters<typeof TaskScopePicker>[0]["boards"];
  emailsValid: boolean;
  onChange: FieldsSetter;
}) {
  return (
    <>
      <LabelRow icon={Users} label="Participants">
        <InlineText
          label="Participants"
          value={fields.participants}
          placeholder="Add people"
          disabled={locked}
          invalid={!emailsValid}
          onChange={(participants) =>
            onChange((current) => ({ ...current, participants }))
          }
        />
      </LabelRow>
      <LabelRow icon={Link2} label="Task scope">
        <TaskScopeField
          taskIds={fields.taskScope}
          tasks={tasks}
          boards={boards}
          spaceId={fields.spaceId}
          locked={locked}
          onChange={(taskScope) =>
            onChange((current) => ({ ...current, taskScope }))
          }
        />
      </LabelRow>
    </>
  );
}

/**
 * One line however many tasks are linked: the first names as small chips and
 * "+N"; the popup lists them all (each removable) above the task picker.
 */
function TaskScopeField({
  taskIds,
  tasks,
  boards,
  spaceId,
  locked,
  onChange,
}: {
  taskIds: string[];
  tasks: Parameters<typeof TaskScopePicker>[0]["tasks"];
  boards: Parameters<typeof TaskScopePicker>[0]["boards"];
  spaceId: string | null;
  locked: boolean;
  onChange: (taskIds: string[]) => void;
}) {
  const linked = tasks.filter((task) => taskIds.includes(task.id));
  const shown = linked.slice(0, 2);
  const more = taskIds.length - shown.length;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={locked}
          className="flex h-8 min-w-0 max-w-full items-center gap-1 rounded-md px-1.5 text-sm hover:bg-accent disabled:hover:bg-transparent"
        >
          {taskIds.length === 0 ? (
            <span className="text-muted-foreground">Link tasks</span>
          ) : (
            <>
              {shown.map((task) => (
                <span
                  key={task.id}
                  className="min-w-0 max-w-[8rem] truncate rounded-full bg-accent px-2 py-0.5 text-xs"
                  title={task.summary}
                >
                  {task.summary}
                </span>
              ))}
              {more > 0 ? (
                <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs text-muted-foreground">
                  +{more}
                </span>
              ) : null}
            </>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-80 flex-col gap-2 p-2">
        {linked.length > 0 ? (
          <ul className="flex max-h-40 flex-col overflow-y-auto" aria-label="Linked tasks">
            {linked.map((task) => (
              <li
                key={task.id}
                className="flex min-w-0 items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-accent"
              >
                <span className="shrink-0 text-xs text-muted-foreground">
                  {task.taskKey}
                </span>
                <span className="min-w-0 flex-1 truncate">{task.summary}</span>
                <button
                  type="button"
                  aria-label={`Unlink ${task.summary}`}
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                  onClick={() => onChange(taskIds.filter((id) => id !== task.id))}
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <TaskScopePicker
          boards={boards}
          tasks={tasks}
          value={taskIds}
          selection="multiple"
          spaceId={spaceId}
          onChange={onChange}
        />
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

type FieldsSetter = (update: (current: EventFields) => EventFields) => void;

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
