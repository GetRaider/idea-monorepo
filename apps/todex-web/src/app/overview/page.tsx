"use client";

import { cn } from "@repo/ui";

import { useOpenCreateMenu } from "@components/create-menu";
import { NewButton } from "@components/new-button";
import { PageHeader, pageCanvasClassName } from "@components/shell";

import { OVERVIEW_CANVAS_ID } from "./overview-chapters";
import { OverviewSections } from "./overview-sections";

export default function OverviewPage() {
  const openCreateMenu = useOpenCreateMenu();

  return (
    <main
      id={OVERVIEW_CANVAS_ID}
      className={cn(
        "min-h-0 min-w-0 flex-1 overflow-auto",
        pageCanvasClassName,
      )}
    >
      <PageHeader
        title="Overview"
        actions={<NewButton onClick={openCreateMenu} />}
      />
      <div className="flex w-full min-w-0 flex-col gap-8">
        <OverviewSections />
      </div>
    </main>
  );
}
