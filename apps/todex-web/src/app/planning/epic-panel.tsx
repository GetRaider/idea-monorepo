"use client";

import { useRef, useState, type ReactNode } from "react";
import type { Space } from "@repo/api/todex";

import { EpicIcon } from "@components/icons";
import type { TaskViewMode } from "@/helpers/panel-layout";

import {
  EditorTemplateButton,
  type TemplateTarget,
} from "../knowledge/templates/template-menu";
import { EpicPanelFields } from "./epic-fields";
import { EpicQuickAdd } from "./epic-row";
import { EpicTasks, EpicTitle } from "./epic-section.ui";
import { SpaceTile } from "./space-tile";
import { TaskModeSwitch } from "./task-actions";
import { TaskDescriptionEditor } from "./task-description-editor";
import { QuickAddButton } from "./task-quick-add";
import { PanelSection, TaskMeter } from "./task-section.ui";
import type { EpicEditor } from "./use-epic-editor";

/** The open epic docked beside the board: the short version of `EpicPage`. */
export function EpicPanel({
  editor,
  space,
  navigation,
  onMode,
}: EpicPanelProps) {
  const descriptionRef = useRef<TemplateTarget>(null);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const { tasks, doneCount } = editor;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#0b0b0d] bg-[linear-gradient(rgba(255,255,255,0.027),transparent_140px)] px-1.5 pb-1.5">
      <header className="flex h-[46px] shrink-0 items-center gap-2 pl-3 pr-1">
        <span className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted-foreground">
          {space ? <SpaceTile space={space} size={18} /> : null}
          <span className="truncate">{space?.name}</span>
          <span aria-hidden>›</span>
          <EpicIcon size={13} className="shrink-0" />
          Epic
        </span>
        <TaskModeSwitch mode="docked" onMode={onMode} />
        {navigation}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto rounded-[10px] border border-[#222226] bg-[#141416] px-[18px] pb-[18px] pt-1">
        <EpicTitle
          editor={editor}
          className="mb-2 mt-2.5 text-[21px] font-[650] leading-[1.3] tracking-[-0.015em]"
        />
        <EpicPanelFields editor={editor} />
        <PanelSection
          title="Description"
          actions={<EditorTemplateButton editorRef={descriptionRef} />}
        >
          <TaskDescriptionEditor
            ref={descriptionRef}
            appearance="plain"
            contentClassName="min-h-0"
            content={editor.description}
            onChange={editor.changeDescription}
          />
        </PanelSection>
        <PanelSection
          title="Tasks"
          count={tasks.length}
          actions={
            <QuickAddButton
              target={editor.epic.name}
              onClick={() => setIsAddingTask(true)}
            />
          }
        >
          {tasks.length > 0 ? (
            <div className="mb-3">
              <TaskMeter
                label="Done"
                value={`${doneCount} of ${tasks.length}`}
                percent={(doneCount / tasks.length) * 100}
                color="#8fe0a8"
              />
            </div>
          ) : null}
          {isAddingTask ? (
            <div className="mb-3">
              <EpicQuickAdd
                epic={editor.epic}
                layout="card"
                onClose={() => setIsAddingTask(false)}
              />
            </div>
          ) : null}
          <EpicTasks editor={editor} />
        </PanelSection>
      </div>
    </div>
  );
}

interface EpicPanelProps {
  editor: EpicEditor;
  space: Space | undefined;
  /** The menu and close. */
  navigation: ReactNode;
  onMode: (mode: TaskViewMode) => void;
}
