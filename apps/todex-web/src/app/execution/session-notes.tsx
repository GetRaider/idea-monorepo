"use client";

import { useEffect, useRef, useState } from "react";
import type { ExecutionSession } from "@repo/api/todex";

import {
  EditorTemplateButton,
  type TemplateTarget,
} from "../knowledge/templates/template-menu";
import { TaskDescriptionEditor } from "../planning/task-description-editor";
import { useExecution } from "./execution-provider";

/** Mount with the session id as key: what is typed here wins over refetched notes. */
export function SessionNotes({ session }: { session: ExecutionSession }) {
  const {
    actions: { saveNotes },
  } = useExecution();
  const [initialNotes] = useState(session.notes);
  const editorRef = useRef<TemplateTarget>(null);
  const pendingRef = useRef<string | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const saveRef = useRef(saveNotes);
  saveRef.current = saveNotes;

  function flush() {
    window.clearTimeout(timerRef.current);
    if (pendingRef.current == null) return;
    saveRef.current(session.id, pendingRef.current);
    pendingRef.current = null;
  }
  const flushRef = useRef(flush);
  flushRef.current = flush;

  useEffect(() => {
    const saveNow = () => flushRef.current();
    window.addEventListener("pagehide", saveNow);
    return () => {
      window.removeEventListener("pagehide", saveNow);
      saveNow();
    };
  }, []);

  return (
    <div
      role="group"
      aria-label="Session notes"
      className="relative"
      onBlur={flush}
    >
      <div className="[&>div]:border-[#232327] [&>div]:bg-[#0f0f10] [&>div]:pr-9">
        <TaskDescriptionEditor
          ref={editorRef}
          content={initialNotes}
          placeholder="What you did, decisions, blockers. Type / for blocks, @ to mention"
          onChange={(notes) => {
            pendingRef.current = notes;
            window.clearTimeout(timerRef.current);
            timerRef.current = window.setTimeout(flush, SAVE_DEBOUNCE_MS);
          }}
        />
      </div>
      <EditorTemplateButton
        className="absolute right-2 top-3"
        editorRef={editorRef}
      />
    </div>
  );
}

const SAVE_DEBOUNCE_MS = 600;
