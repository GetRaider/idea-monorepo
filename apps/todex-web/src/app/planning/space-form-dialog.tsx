"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DEFAULT_SPACE_COLOR,
  DEFAULT_SPACE_ICON,
  MAX_INITIAL_SECTIONS,
  SPACE_ICONS,
} from "@repo/api/todex";
import type { Space, SpaceIcon } from "@repo/api/todex";
import { cn, Select, SelectValue, useDialogClose } from "@repo/ui";

import {
  Button,
  Dialog,
  DialogActions,
  DialogCancelButton,
  Field,
  SelectContent,
  SelectItem,
  SelectTrigger,
  TextField,
} from "@components/ui";
import { SpaceColorPicker } from "@components/space-color-picker";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import {
  dailyMinutes,
  DISTRIBUTION_QUERY_KEY,
  formatDuration,
  parseDailyHours,
  setAllocationMinutes,
  WEEK_ORDER,
} from "../calendar/time-distribution-helpers";
import { useCalendarEnabled } from "../settings/use-calendar-enabled";
import { parseSectionNames } from "./space-sections";
import { SpaceStagesField, useSpaceStages } from "./space-stages-field";
import { SpaceTile, SpaceGlyph } from "./space-tile";
import { useTasks } from "./tasks-provider";

/** Creates a Space, or edits `space`. */
export function SpaceFormDialog({
  space,
  folderId = null,
  onClose,
}: SpaceFormDialogProps) {
  return (
    <Dialog
      title={space ? "Edit Space" : "New Space"}
      maxWidth={460}
      onClose={onClose}
    >
      <SpaceForm space={space} folderId={folderId} />
    </Dialog>
  );
}

function SpaceForm({ space, folderId }: SpaceFormProps) {
  const {
    state: { folders },
    actions: { createBoard, updateBoard },
  } = useTasks();
  const close = useDialogClose();
  const dailyTime = useDailyTime(space);
  const progress = useSpaceStages(space);
  const [name, setName] = useState(space?.name ?? "");
  const [icon, setIcon] = useState(space ? space.icon : DEFAULT_SPACE_ICON);
  const [color, setColor] = useState(space?.color ?? DEFAULT_SPACE_COLOR);
  const [folder, setFolder] = useState(
    (space ? space.folderId : folderId) ?? NO_FOLDER,
  );
  const [sections, setSections] = useState("General");
  const [dailyText, setDailyText] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const preview = { color, icon, isInbox: false };
  const sectionNames = parseSectionNames(sections);
  const isValid =
    name.trim() !== "" &&
    (dailyText === null || parseDailyHours(dailyText) !== null) &&
    (space !== undefined || sectionNames.length <= MAX_INITIAL_SECTIONS);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!isValid) return;
    const minutes = dailyText === null ? null : parseDailyHours(dailyText);
    const body = {
      name: name.trim(),
      icon,
      color,
      folderId: folder === NO_FOLDER ? null : folder,
    };
    setIsSaving(true);
    try {
      const saved = space
        ? await updateBoard(space.id, body)
        : await createBoard({
            ...body,
            ...(sectionNames.length > 0 ? { sections: sectionNames } : {}),
          });
      if (minutes !== null) await dailyTime.save(saved.id, minutes);
      await progress.save().catch(() => {
        toast.error("Could not save the progress stages");
      });
      close();
    } catch {
      setIsSaving(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(event) => void submit(event)}
    >
      <div className="flex items-center gap-3">
        <SpaceTile space={preview} size={44} />
        <input
          autoFocus
          aria-label="Space name"
          placeholder="Space name, e.g. Side projects"
          maxLength={200}
          value={name}
          className="min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none placeholder:text-[#5b5b62]"
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <Field label="Icon">
        <div
          role="listbox"
          aria-label="Icon"
          className="grid max-h-[182px] grid-cols-[repeat(auto-fill,34px)] justify-between gap-1 overflow-y-auto rounded-[10px] border border-[#222226] bg-[#0b0b0d] p-1.5"
        >
          {SPACE_ICONS.map((option) => (
            <button
              key={option}
              type="button"
              role="option"
              aria-label={iconLabel(option)}
              title={iconLabel(option)}
              aria-selected={icon === option}
              className={cn(
                "flex size-[34px] items-center justify-center rounded-[9px] border border-transparent text-[#8d8d93] outline-none hover:bg-white/[0.05] hover:text-foreground focus-visible:border-white/35",
                icon === option &&
                  "border-[#e6e6e9] bg-white/[0.06] text-foreground",
              )}
              onClick={() => setIcon(option)}
            >
              <SpaceGlyph space={{ ...preview, icon: option }} size={16} />
            </button>
          ))}
        </div>
      </Field>
      <Field label="Color">
        <SpaceColorPicker value={color} onChange={setColor} />
      </Field>
      <Field label="Folder">
        <Select value={folder} onValueChange={setFolder}>
          <SelectTrigger aria-label="Folder">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_FOLDER}>No folder</SelectItem>
            {folders.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {space ? null : (
        <Field
          label="Planning sections"
          note={
            sectionNames.length > MAX_INITIAL_SECTIONS
              ? `At most ${MAX_INITIAL_SECTIONS} sections to start with.`
              : "Comma-separated. You can add more later."
          }
        >
          <TextField
            aria-label="Planning sections"
            placeholder="Engineering, Product, Marketing"
            value={sections}
            onChange={(event) => setSections(event.target.value)}
          />
        </Field>
      )}
      {progress.stages ? (
        <SpaceStagesField
          stages={progress.stages}
          onChange={progress.setStages}
        />
      ) : null}
      {dailyTime.enabled ? (
        <Field label="Daily time">
          {dailyTime.minutes === null ? (
            <p className="text-xs text-muted-foreground">
              Differs per weekday. Change it in <DistributionLink />.
            </p>
          ) : (
            <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
              <TextField
                aria-label="Hours per day"
                aria-invalid={
                  dailyText !== null && parseDailyHours(dailyText) === null
                }
                inputMode="decimal"
                disabled={dailyTime.isPending}
                value={dailyText ?? formatDuration(dailyTime.minutes)}
                className="w-16 shrink-0 tabular-nums"
                onChange={(event) => setDailyText(event.target.value)}
              />
              <span>
                hours per day by default. Fine-tune it per weekday in{" "}
                <DistributionLink />.
              </span>
            </div>
          )}
        </Field>
      ) : null}
      <DialogActions>
        <DialogCancelButton />
        <Button type="submit" size="lg" loading={isSaving} disabled={!isValid}>
          {space ? "Save" : "Create Space"}
        </Button>
      </DialogActions>
    </form>
  );
}

/** "piggyBank" reads "Piggy bank". */
function iconLabel(icon: SpaceIcon): string {
  const words = icon.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`);
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function DistributionLink() {
  const close = useDialogClose();
  return (
    <Link
      href="/calendar/distribution"
      className="text-foreground underline underline-offset-2"
      onClick={close}
    >
      Time distribution
    </Link>
  );
}

function useDailyTime(space: Space | undefined) {
  const { enabled } = useCalendarEnabled();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: DISTRIBUTION_QUERY_KEY,
    queryFn: () => todexClient.calendar.distribution.get(),
    enabled,
  });
  const current = query.data?.spaces.find((item) => item.spaceId === space?.id);

  /** The Space itself is saved by then, so a failure only says so. */
  async function save(spaceId: string, minutes: number) {
    const allocations = WEEK_ORDER.reduce(
      (result, weekday) => setAllocationMinutes(result, weekday, minutes),
      current?.allocations ?? [],
    );
    try {
      const saved = await todexClient.calendar.distribution.update({
        spaces: [{ spaceId, tier: current?.tier ?? null, allocations }],
        dayBounds: [],
      });
      queryClient.setQueryData(DISTRIBUTION_QUERY_KEY, saved);
      void queryClient.invalidateQueries({ queryKey: ["calendar-overview"] });
    } catch {
      toast.error("Could not save the daily time");
    }
  }

  return {
    // Without the current week an edit could overwrite it.
    enabled: enabled && !query.isError,
    isPending: query.isPending,
    minutes: dailyMinutes(current?.allocations ?? []),
    save,
  };
}

const NO_FOLDER = "none";

interface SpaceFormDialogProps {
  space?: Space;
  /** Folder a new Space starts in. */
  folderId?: string | null;
  onClose: () => void;
}

interface SpaceFormProps {
  space: Space | undefined;
  folderId: string | null;
}
