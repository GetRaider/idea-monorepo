"use client";

import { useState, type KeyboardEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { GoalActivity, GoalComment } from "@repo/api/todex";

import { CloseIcon } from "@components/icons";
import { formatDayAndTime } from "@lib/time-format";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";
import { useTimeFormat } from "@lib/use-time-format";

import { GrowingTextarea } from "../planning/growing-textarea";
import {
  TaskCard,
  TaskLine,
  TaskLineNote,
  TaskTabs,
} from "../planning/task-section.ui";
import { goalHistoryLine } from "./goal-history";

/** Comments on a goal and the history of its status and dates. */
export function GoalActivityCard({ goalId, savedAt }: GoalActivityCardProps) {
  const [tab, setTab] = useState("Comments");
  const timeFormat = useTimeFormat();
  // A saved goal may have a new history line, hence `savedAt`.
  const { data: activity, isError } = useQuery({
    queryKey: ["goal-activity", goalId, savedAt],
    queryFn: () => todexClient.docs.activity(goalId),
    placeholderData: (previous) => previous,
  });
  const comments = activity?.filter(isComment).toReversed();
  const history = activity?.flatMap((entry) =>
    entry.kind === "comment" ? [] : [entry],
  );

  return (
    <TaskCard
      label="Activity"
      header={
        <TaskTabs
          label="Activity"
          active={tab}
          onChange={setTab}
          tabs={[
            { id: "Comments", count: comments?.length },
            { id: "History", count: history?.length },
          ]}
        />
      }
    >
      <div role="tabpanel" aria-label={tab}>
        {isError ? (
          <TaskLineNote>Could not load activity</TaskLineNote>
        ) : tab === "History" ? (
          history?.map((entry) => (
            <TaskLine
              key={entry.id}
              lead={
                <span
                  aria-hidden
                  className="size-1.5 rounded-full bg-[#55555b]"
                />
              }
              title={goalHistoryLine(entry, new Date().getFullYear())}
              detail={formatDayAndTime(new Date(entry.createdAt), timeFormat)}
            />
          ))
        ) : (
          <GoalComments goalId={goalId} comments={comments ?? []} />
        )}
      </div>
    </TaskCard>
  );
}

function GoalComments({ goalId, comments }: GoalCommentsProps) {
  const queryClient = useQueryClient();
  const timeFormat = useTimeFormat();
  const [text, setText] = useState("");
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["goal-activity", goalId] });
  const add = useMutation({
    mutationFn: (comment: string) => todexClient.docs.comment(goalId, comment),
    onMutate: () => setText(""),
    onSuccess: refresh,
    onError: (_error, comment) => {
      setText((current) => current || comment);
      toast.error("Could not add the comment");
    },
  });
  const remove = useMutation({
    mutationFn: (commentId: string) =>
      todexClient.docs.removeComment(goalId, commentId),
    onSuccess: refresh,
    onError: () => toast.error("Could not delete the comment"),
  });

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    )
      return;
    event.preventDefault();
    if (text.trim()) add.mutate(text.trim());
  }

  return (
    <>
      {comments.map((comment) => (
        <div
          key={comment.id}
          className="group flex items-start gap-2.5 border-t border-[#222226] px-4 py-3 first:border-t-0"
        >
          <p className="min-w-0 flex-1 whitespace-pre-wrap text-[13.5px] leading-6 [overflow-wrap:anywhere]">
            {comment.text}
          </p>
          <span className="shrink-0 text-xs leading-6 tabular-nums text-[#6f6f76]">
            {formatDayAndTime(new Date(comment.createdAt), timeFormat)}
          </span>
          <button
            type="button"
            aria-label="Delete comment"
            title="Delete comment"
            disabled={remove.isPending}
            className="flex size-6 shrink-0 items-center justify-center rounded text-[#6f6f76] opacity-0 hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
            onClick={() => remove.mutate(comment.id)}
          >
            <CloseIcon size={12} />
          </button>
        </div>
      ))}
      <div className="border-t border-[#222226] px-4 py-3 first:border-t-0">
        <GrowingTextarea
          aria-label="Write a comment"
          placeholder="Write a comment and press Enter"
          value={text}
          maxLength={COMMENT_LIMIT}
          className="text-[13.5px] leading-6"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={sendOnEnter}
        />
      </div>
    </>
  );
}

function isComment(entry: GoalActivity): entry is GoalComment {
  return entry.kind === "comment";
}

const COMMENT_LIMIT = 4000;

interface GoalActivityCardProps {
  goalId: string;
  /** When the goal was last saved. */
  savedAt: string;
}

interface GoalCommentsProps {
  goalId: string;
  comments: GoalComment[];
}
