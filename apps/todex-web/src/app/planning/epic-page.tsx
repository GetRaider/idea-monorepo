"use client";

import { useRef, useState, type ReactNode } from "react";
import type { Space } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { EpicIcon } from "@components/icons";
import { pageCanvasClassName } from "@/components/shell";
import type { TaskViewMode } from "@/helpers/panel-layout";

import {
  EditorTemplateButton,
  type TemplateTarget,
} from "../knowledge/templates/template-menu";
import { EpicPageFields } from "./epic-fields";
import { EpicQuickAdd } from "./epic-row";
import { EpicTasks, EpicTitle } from "./epic-section.ui";
import { SpaceTile } from "./space-tile";
import { TaskModeSwitch } from "./task-actions";
import { TaskDescriptionEditor } from "./task-description-editor";
import { QuickAddButton } from "./task-quick-add";
import { TaskCard, TaskMeter } from "./task-section.ui";
import type { EpicEditor } from "./use-epic-editor";

/** The open epic over the whole canvas. */
export function EpicPage({ editor, space, navigation, onMode }: EpicPageProps) {
  const descriptionRef = useRef<TemplateTarget>(null);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const { epic, tasks, doneCount } = editor;

  return (
    <div className={cn("min-h-0 flex-1 overflow-y-auto", pageCanvasClassName)}>
      <header className="-mt-1.5 flex flex-wrap items-start gap-x-6 gap-y-3">
        <EpicTitle
          editor={editor}
          className="min-w-[min(100%,20rem)] flex-1 text-[26px] font-bold leading-[34px] tracking-[-0.022em]"
        />
        <div className="flex shrink-0 items-center gap-2">
          {onMode ? <TaskModeSwitch mode="fullscreen" onMode={onMode} /> : null}
          {navigation}
        </div>
      </header>
      <div className="mb-6 mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
        <EpicIcon size={14} />
        Epic
        {space ? (
          <>
            <span aria-hidden>·</span>
            <SpaceTile space={space} size={18} />
            {space.name}
          </>
        ) : null}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <TaskCard
            label="Description"
            header={
              <>
                <h2 className="mr-2.5 text-[15px] font-semibold leading-none">
                  Description
                </h2>
                <EditorTemplateButton editorRef={descriptionRef} />
              </>
            }
            contentClassName="p-4"
          >
            <TaskDescriptionEditor
              ref={descriptionRef}
              appearance="plain"
              contentClassName="min-h-0"
              content={editor.description}
              onChange={editor.changeDescription}
            />
          </TaskCard>
          <TaskCard
            label="Tasks"
            header={
              <>
                <h2 className="flex items-baseline gap-2 text-[15px] font-semibold leading-none">
                  Tasks
                  <span className="text-[13px] font-normal tabular-nums text-[#6f6f76]">
                    {tasks.length}
                  </span>
                </h2>
                <QuickAddButton
                  target={epic.name}
                  className="ml-auto"
                  onClick={() => setIsAddingTask(true)}
                />
              </>
            }
          >
            {isAddingTask ? (
              <EpicQuickAdd
                epic={epic}
                layout="row"
                onClose={() => setIsAddingTask(false)}
              />
            ) : null}
            <EpicTasks editor={editor} />
          </TaskCard>
        </div>
        <TaskCard title="Context">
          <EpicPageFields editor={editor} />
          <div className="border-t border-[#222226] p-4">
            <TaskMeter
              label="Tasks done"
              value={`${doneCount} of ${tasks.length}`}
              percent={tasks.length > 0 ? (doneCount / tasks.length) * 100 : 0}
              color="#8fe0a8"
            />
          </div>
        </TaskCard>
      </div>
    </div>
  );
}

interface EpicPageProps {
  editor: EpicEditor;
  space: Space | undefined;
  /** The menu and close. */
  navigation: ReactNode;
  /** Left out on small screens, where an epic always opens Full. */
  onMode?: (mode: TaskViewMode) => void;
}
