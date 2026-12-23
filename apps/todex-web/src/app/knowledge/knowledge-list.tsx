"use client";

import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import type { Space } from "@repo/api/todex";

import { Button } from "@components/ui";
import { useOpenCreateMenu } from "@components/create-menu";
import { EmptyCard } from "@components/empty-state";
import {
  ChevronIcon,
  FileTextIcon,
  FolderIcon,
  KnowledgeIcon,
  PlusIcon,
} from "@components/icons";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

import { SpaceTile } from "../planning/space-tile";
import { MetaDot } from "../planning/goals/goal.ui";
import {
  TaskCard,
  TaskLineNote,
  TaskTextButton,
} from "../planning/task-section.ui";
import { useDocs } from "./docs-provider";
import {
  KnowledgeItemMenu,
  ResearchLink,
  UNTITLED_DOC,
  formatUpdated,
  knowledgeHref,
  taskCountLabel,
} from "./knowledge.ui";
import {
  groupByTopFolder,
  orderSpaces,
  spaceDocItems,
  type DocListItem,
} from "./knowledge-tree";
import type { TreeItemAction } from "./knowledge-tree-dialogs";

/** Cards of docs: one per Space, or one per top folder inside a Space. */
export function KnowledgeList({
  space,
  folderId,
  onAction,
}: KnowledgeListProps) {
  return space ? (
    <FolderCards space={space} folderId={folderId} onAction={onAction} />
  ) : (
    <SpaceCards onAction={onAction} />
  );
}

function SpaceCards({ onAction }: Pick<KnowledgeListProps, "onAction">) {
  const openCreateMenu = useOpenCreateMenu();
  const {
    state: { docs, folders, spaces },
  } = useDocs();
  const groups = orderSpaces(spaces).map((space) => ({
    space,
    items: spaceDocItems(folders, docs, space.id),
    href: tasksUrlHelper.routing.buildSpaceTabUrl(space.id, "knowledge"),
  }));
  const filled = groups.filter((group) => group.items.length > 0);
  const empty = groups.filter((group) => group.items.length === 0);

  if (filled.length === 0) {
    return (
      <EmptyCard
        icon={KnowledgeIcon}
        title="No docs yet"
        text="Notes, research and specs live here, next to the tasks and goals that use them."
      >
        <Button onClick={() => openCreateMenu({ kind: "doc" })}>New doc</Button>
      </EmptyCard>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {filled.map(({ space, items, href }) => (
        <TaskCard
          key={space.id}
          label={space.name}
          header={
            <CardTitle
              icon={<SpaceTile space={space} size={20} />}
              title={space.name}
              count={items.length}
              aside={
                <Link
                  href={href}
                  className="flex items-center gap-1 text-[12.5px] text-muted-foreground hover:text-foreground"
                >
                  Open in Space
                  <ChevronIcon size={11} />
                </Link>
              }
            />
          }
        >
          <DocItems items={items} onAction={onAction} />
        </TaskCard>
      ))}
      {empty.length > 0 ? (
        <TaskCard
          label="No docs yet"
          header={<CardTitle title="No docs yet" count={empty.length} />}
        >
          <ul className="divide-y divide-[#222226]">
            {empty.map(({ space, href }) => (
              <li key={space.id}>
                <Link
                  href={href}
                  className="flex min-h-[58px] items-center gap-3 px-4 py-2 hover:bg-white/[0.02]"
                >
                  <SpaceTile space={space} size={20} />
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="truncate text-[13.5px] font-medium leading-tight">
                      {space.name}
                    </span>
                    <span className="text-[12.5px] text-muted-foreground">
                      Knowledge is empty
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </TaskCard>
      ) : null}
    </div>
  );
}

function FolderCards({ space, folderId, onAction }: FolderCardsProps) {
  const {
    state: { docs, folders, creatingDoc },
    actions: { createDoc },
  } = useDocs();
  const groups = groupByTopFolder({
    folders,
    docs,
    spaceId: space.id,
    parentId: folderId,
  });

  if (groups.length === 0) {
    return (
      <EmptyCard
        icon={folderId ? FolderIcon : KnowledgeIcon}
        title={folderId ? "This folder is empty" : "No docs yet"}
        text={
          folderId
            ? "Add a doc here, or move one in from the tree."
            : "Keep briefs, notes and research next to the tasks they belong to."
        }
      >
        <Button
          loading={creatingDoc}
          onClick={() => void createDoc({ spaceId: space.id, folderId })}
        >
          New doc
        </Button>
      </EmptyCard>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {groups.map(({ folder, docs: items }) => {
        if (!folder) {
          const title = folderId ? "In this folder" : "Not in a folder";
          return (
            <TaskCard
              key="loose"
              label={title}
              header={
                <CardTitle
                  icon={<FileTextIcon size={15} className="text-[#8d8d93]" />}
                  title={title}
                  count={items.length}
                />
              }
            >
              <DocItems items={items} onAction={onAction} />
            </TaskCard>
          );
        }
        const item = {
          kind: "folder" as const,
          id: folder.id,
          name: folder.name,
        };
        return (
          <TaskCard
            key={folder.id}
            label={folder.name}
            header={
              <KnowledgeItemMenu item={item} onAction={onAction}>
                <div className="flex min-w-0 flex-1 items-center">
                  <CardTitle
                    icon={<FolderIcon size={15} className="text-[#c9b98a]" />}
                    title={folder.name}
                    href={knowledgeHref(item)}
                    count={items.length}
                    aside={
                      <TaskTextButton
                        aria-label={`New doc in ${folder.name}`}
                        disabled={creatingDoc}
                        onClick={() =>
                          void createDoc({
                            spaceId: space.id,
                            folderId: folder.id,
                          })
                        }
                      >
                        <PlusIcon size={12} />
                        Doc
                      </TaskTextButton>
                    }
                  />
                </div>
              </KnowledgeItemMenu>
            }
          >
            {items.length > 0 ? (
              <DocItems items={items} onAction={onAction} />
            ) : (
              <TaskLineNote>Empty folder</TaskLineNote>
            )}
          </TaskCard>
        );
      })}
    </div>
  );
}

function CardTitle({ icon, title, href, count, aside }: CardTitleProps) {
  return (
    <>
      <h2 className="flex min-w-0 items-center gap-2 text-[15px] font-semibold leading-tight">
        {icon}
        {href ? (
          <Link href={href} className="truncate hover:underline">
            {title}
          </Link>
        ) : (
          <span className="truncate">{title}</span>
        )}
      </h2>
      <span className="ml-2 text-[13px] tabular-nums text-[#6f6f76]">
        {count}
      </span>
      {aside ? <span className="ml-auto shrink-0 pl-3">{aside}</span> : null}
    </>
  );
}

function DocItems({ items, onAction }: DocItemsProps) {
  return (
    <ul className="divide-y divide-[#222226]">
      {items.map(({ doc, path }) => {
        const item = { kind: "doc" as const, id: doc.id, name: doc.title };
        const meta: ReactNode[] = [
          path.length > 0 ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <FolderIcon size={13} className="shrink-0" />
              <span className="truncate">{path.join(" / ")}</span>
            </span>
          ) : null,
          doc.research ? <ResearchLink research={doc.research} /> : null,
          doc.usedInTasks > 0
            ? `Used in ${taskCountLabel(doc.usedInTasks)}`
            : null,
          `Updated ${formatUpdated(doc.updatedAt)}`,
        ].filter(Boolean);
        return (
          <KnowledgeItemMenu key={doc.id} item={item} onAction={onAction}>
            <li className="relative flex min-h-[58px] items-center gap-3 px-4 py-2 hover:bg-white/[0.02]">
              <FileTextIcon size={15} className="shrink-0 self-start mt-1" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Link
                  href={knowledgeHref(item)}
                  className="truncate text-[13.5px] font-medium leading-tight outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
                >
                  {doc.title || UNTITLED_DOC}
                </Link>
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 text-[12.5px] text-muted-foreground">
                  {meta.map((part, index) => (
                    <Fragment key={index}>
                      {index > 0 ? <MetaDot /> : null}
                      {part}
                    </Fragment>
                  ))}
                </div>
              </div>
              <ChevronIcon size={12} className="shrink-0 text-[#6f6f76]" />
            </li>
          </KnowledgeItemMenu>
        );
      })}
    </ul>
  );
}

interface KnowledgeListProps {
  space?: Space;
  folderId: string | null;
  onAction: (action: TreeItemAction) => void;
}

interface FolderCardsProps extends KnowledgeListProps {
  space: Space;
}

interface CardTitleProps {
  icon?: ReactNode;
  title: string;
  href?: string;
  count: number;
  aside?: ReactNode;
}

interface DocItemsProps {
  items: DocListItem[];
  onAction: (action: TreeItemAction) => void;
}
