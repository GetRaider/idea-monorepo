"use client";

import type { ReactNode } from "react";

import { LayersIcon, RowsIcon } from "@components/icons";

import { useBoardAxes } from "./board-axes";
import { SpaceTile } from "./space-tile";
import { StatusGlyph } from "./task-board.ui";
import { TaskPriorityChip } from "./task-chips";
import {
  FieldSelect,
  PageField,
  PanelField,
  PriorityFieldMark,
  StatusSelect,
  pageFieldsClassName,
  panelFieldsClassName,
} from "./task-fields";
import { useTasks } from "./tasks-provider";
import type { EpicEditor } from "./use-epic-editor";

/** Label and value rows of the Full view. */
export function EpicPageFields({ editor }: EpicFieldsProps) {
  const fields = useEpicFields(editor);
  return (
    <dl className={`${pageFieldsClassName} px-4 py-3`}>
      {fields.map(({ label, control }) => (
        <PageField key={label} label={label}>
          {control}
        </PageField>
      ))}
    </dl>
  );
}

/** The same fields with icons, as the Short view shows them. */
export function EpicPanelFields({ editor }: EpicFieldsProps) {
  const fields = useEpicFields(editor);
  return (
    <dl className={panelFieldsClassName}>
      {fields.map(({ label, icon, control }) => (
        <PanelField
          key={label}
          label={label}
          icon={icon}
          className={label === "Status" ? "[&_svg]:hidden" : undefined}
        >
          {control}
        </PanelField>
      ))}
    </dl>
  );
}

function useEpicFields({ epic, save }: EpicEditor): EpicField[] {
  const {
    state: { boards },
  } = useTasks();
  const sections = useBoardAxes(epic.spaceId).data?.sections ?? [];
  const space = boards.find((board) => board.id === epic.spaceId);

  const fields: EpicField[] = [
    {
      label: "Status",
      icon: <StatusGlyph status={epic.status} />,
      control: (
        <StatusSelect
          status={epic.status}
          onSelect={(status) => save({ status })}
        />
      ),
    },
    {
      label: "Priority",
      icon: <PriorityFieldMark priority={epic.priority} />,
      control: (
        <TaskPriorityChip
          priority={epic.priority}
          onSelect={(priority) => save({ priority })}
        />
      ),
    },
  ];
  if (!space) return fields;
  fields.push({
    label: "Space",
    icon: <LayersIcon size={15} />,
    control: (
      <span className="flex min-w-0 items-center gap-1.5">
        <SpaceTile space={space} size={16} />
        <span className="truncate">{space.name}</span>
      </span>
    ),
  });
  if (space.isInbox) return fields;
  fields.push({
    label: "Section",
    icon: <RowsIcon size={15} />,
    control: (
      <FieldSelect
        label="Section"
        value={epic.sectionId}
        onChange={(sectionId) => {
          if (sectionId) save({ sectionId });
        }}
        options={sections.map((section) => ({
          value: section.id,
          label: section.name,
        }))}
      />
    ),
  });
  return fields;
}

interface EpicFieldsProps {
  editor: EpicEditor;
}

interface EpicField {
  label: string;
  icon: ReactNode;
  control: ReactNode;
}
