"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type MutableRefObject,
} from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_USER_PREFERENCES } from "@repo/api/todex";
import type { TimeFormat } from "@repo/api/todex";

import {
  cn,
  Spinner,
  SpinnerRing,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/ui";
import { usePresence } from "@repo/ui/lib/use-presence";

import { EmptyState } from "@components/empty-state";
import { MessageSquareIcon } from "@components/icons";
import { Button } from "@components/ui";
import { formatDayAndTime } from "@lib/time-format";
import { toast } from "@lib/toast";
import { env } from "@lib/env";
import { todexClient } from "@lib/todex-client";
import { useTimeFormat } from "@lib/use-time-format";

import {
  useAiEnabled,
  useUserPreferences,
} from "../app/settings/use-calendar-enabled";

export function AgentWidget() {
  const aiEnabled = useAiEnabled();
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const closeRef = useRef<CloseHandle>({ requestClose: null });
  const createConversation = useCreateConversation(setConversationId);

  useEffect(() => {
    if (!aiEnabled) setOpen(false);
  }, [aiEnabled]);

  const toggle = useCallback(() => {
    if (closeRef.current.requestClose) closeRef.current.requestClose();
    else setOpen(true);
  }, []);

  useEffect(() => {
    if (!aiEnabled) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "j" || !event.metaKey || event.repeat) {
        return;
      }
      event.preventDefault();
      toggle();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [aiEnabled, toggle]);

  if (!aiEnabled) return null;

  const panel = open ? (
    <AgentPanel closeRef={closeRef} onClose={() => setOpen(false)}>
      {conversationId ? (
        <AgentThread
          key={conversationId}
          conversationId={conversationId}
          creating={createConversation.isPending}
          onBack={() => setConversationId(null)}
          onNew={() => createConversation.mutate()}
        />
      ) : (
        <AgentConversationList
          creating={createConversation.isPending}
          onOpen={setConversationId}
          onNew={() => createConversation.mutate()}
        />
      )}
    </AgentPanel>
  ) : null;

  return (
    <>
      {panel ? createPortal(panel, document.body) : null}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={open ? "Close agent" : "Open agent"}
            aria-expanded={open}
            onClick={toggle}
            className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-[7px] border border-[#26262b] bg-[linear-gradient(#1f1f23,#17171a)] text-[#8d8d93] shadow-[inset_0_1px_0_rgba(255,255,255,0.043)] transition-colors hover:border-[#34343a] hover:text-[#dedee2]"
          >
            <span aria-hidden className="ai-orb" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Todex AI · ⌘J</TooltipContent>
      </Tooltip>
    </>
  );
}

const PANEL_EXIT_MS = 200;

function AgentPanel({
  closeRef,
  onClose,
  children,
}: {
  closeRef: MutableRefObject<CloseHandle>;
  onClose: () => void;
  children: ReactNode;
}) {
  const presence = usePresence({ onExited: onClose, exitMs: PANEL_EXIT_MS });
  const { requestClose, ref: panelRef, state } = presence;

  useEffect(() => {
    const handle = closeRef.current;
    handle.requestClose = requestClose;
    return () => {
      handle.requestClose = null;
    };
  }, [closeRef, requestClose]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      requestClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [requestClose]);

  return (
    <section
      ref={panelRef}
      data-state={state}
      role="dialog"
      aria-label="Agent"
      className="fixed right-4 top-[4.25rem] z-[4000] flex h-[min(36rem,calc(100vh-5.5rem))] w-[22.5rem] origin-top-right flex-col overflow-hidden rounded-2xl border border-border bg-panel shadow-2xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:slide-in-from-top-4 data-[state=closed]:slide-out-to-top-4 duration-base ease-out-soft data-[state=closed]:ease-in-soft fill-mode-both motion-reduce:animate-none"
    >
      {children}
    </section>
  );
}

function AgentConversationList({
  creating,
  onOpen,
  onNew,
}: {
  creating: boolean;
  onOpen: (conversationId: string) => void;
  onNew: () => void;
}) {
  const queryClient = useQueryClient();
  const timeFormat = useTimeFormat();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const conversations = useQuery({
    queryKey: ["agent", "conversations"],
    queryFn: () => todexClient.agent.conversations.list(),
  });
  const remove = useMutation({
    mutationFn: (conversationId: string) =>
      todexClient.agent.conversations.remove(conversationId),
    onSuccess: async () => {
      setConfirmId(null);
      await queryClient.invalidateQueries({
        queryKey: ["agent", "conversations"],
      });
    },
    onError: (error) => toast.error(readError(error)),
  });
  const deleting = remove.isPending;

  return (
    <>
      <WidgetHeader title="Chats" />
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {conversations.isLoading ? (
          <Spinner delay={150} className="py-6" />
        ) : null}
        {conversations.isError ? (
          <p className="px-2 py-6 text-center text-sm text-destructive">
            {readError(conversations.error)}
          </p>
        ) : null}
        {conversations.data?.length === 0 ? (
          <EmptyState
            icon={MessageSquareIcon}
            title="No chats yet"
            text="Start one and ask about your tasks, docs or calendar."
          />
        ) : null}
        <ul className="flex flex-col gap-1">
          {conversations.data?.map((conversation) => (
            <li key={conversation.id}>
              <div className="flex items-center gap-1 rounded-lg hover:bg-white/5">
                <button
                  type="button"
                  onClick={() => onOpen(conversation.id)}
                  className="min-w-0 flex-1 px-2 py-2 text-left"
                >
                  <span className="block truncate text-sm">
                    {conversationTitle(
                      conversation.title ?? conversation.preview,
                    )}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {formatWhen(conversation.updatedAt, timeFormat)}
                  </span>
                </button>
                {confirmId === conversation.id ? (
                  <button
                    type="button"
                    aria-busy={deleting || undefined}
                    disabled={deleting}
                    onClick={() => remove.mutate(conversation.id)}
                    className="relative mr-1 shrink-0 rounded-md px-2 py-1 text-xs text-destructive hover:bg-white/5"
                  >
                    <span className={deleting ? "invisible" : undefined}>
                      Delete
                    </span>
                    {deleting ? (
                      <SpinnerRing className="absolute inset-0 m-auto size-4 border-2" />
                    ) : null}
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label="Delete chat"
                    onClick={() => setConfirmId(conversation.id)}
                    className="mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-white/5 hover:text-foreground"
                  >
                    <TrashIcon />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="border-t border-border p-3">
        <Button className="w-full" loading={creating} onClick={onNew}>
          New chat
        </Button>
      </div>
    </>
  );
}

function AgentThread({
  conversationId,
  creating,
  onBack,
  onNew,
}: {
  conversationId: string;
  creating: boolean;
  onBack: () => void;
  onNew: () => void;
}) {
  const queryClient = useQueryClient();
  const preferences = useUserPreferences().data ?? DEFAULT_USER_PREFERENCES;
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState(preferences.agentMode);
  const [webResearch, setWebResearch] = useState(preferences.agentWebSearch);
  const [jobId, setJobId] = useState<string | null>(null);
  const lastSeq = useRef(0);
  const [liveText, setLiveText] = useState("");
  const scrollerRef = useRef<HTMLDivElement>(null);
  const conversation = useQuery({
    queryKey: ["agent", "conversation", conversationId],
    queryFn: () => todexClient.agent.conversations.get(conversationId),
  });
  const job = useQuery({
    queryKey: ["agent", "job", jobId],
    queryFn: () => todexClient.agent.jobs.get(jobId ?? ""),
    enabled: Boolean(jobId),
    refetchOnWindowFocus: false,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === "pending" || status === "running") return 1200;
      return false;
    },
  });
  const jobStatus = job.data?.status;
  const activeJobId = job.data?.id;
  const working = jobStatus === "pending" || jobStatus === "running";
  const awaiting = jobStatus === "awaiting_confirmation";
  const confirm = useMutation({
    mutationFn: (decision: "approve" | "reject" | "allow") => {
      if (!jobId) throw new Error("Missing job");
      return todexClient.agent.jobs.confirm(jobId, decision);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["agent", "job", jobId],
      });
    },
    onError: (error) => toast.error(readError(error)),
  });
  const postMessage = useMutation({
    mutationFn: (input: {
      message: string;
      mode: "execute" | "ask";
      webResearch: boolean;
    }) =>
      todexClient.agent.conversations.postMessage(
        conversationId,
        input.message,
        input.mode,
        input.webResearch,
      ),
    onSuccess: async (accepted) => {
      setDraft("");
      setJobId(accepted.jobId);
      await queryClient.invalidateQueries({
        queryKey: ["agent", "conversation", conversationId],
      });
    },
    onError: (error) => toast.error(readError(error)),
  });

  useEffect(() => {
    if (!activeJobId) return;
    if (
      jobStatus !== "completed" &&
      jobStatus !== "failed" &&
      jobStatus !== "awaiting_confirmation"
    ) {
      return;
    }
    void queryClient.invalidateQueries({
      queryKey: ["agent", "conversation", conversationId],
    });
    void queryClient.invalidateQueries({
      queryKey: ["agent", "conversations"],
    });
    if (jobStatus === "awaiting_confirmation") return;
    if (jobStatus === "completed") {
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["docs"] });
    }
  }, [activeJobId, conversationId, jobStatus, queryClient]);

  useEffect(() => {
    if (!jobId || (!working && !awaiting)) return;
    if (working) setLiveText("");
    const controller = new AbortController();
    void readJobEvents(jobId, lastSeq, controller.signal, {
      onDelta: (text) => setLiveText((current) => current + text),
      onResync: () => {
        setLiveText("");
        void queryClient.invalidateQueries({
          queryKey: ["agent", "job", jobId],
        });
        void queryClient.invalidateQueries({
          queryKey: ["agent", "conversation", conversationId],
        });
      },
    });
    return () => controller.abort();
  }, [awaiting, conversationId, jobId, queryClient, working]);

  useEffect(() => {
    if (working) return;
    setLiveText("");
  }, [working]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollTop = scroller.scrollHeight;
  }, [conversation.data?.messages, working, liveText]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || postMessage.isPending || working || awaiting) return;
    postMessage.mutate({ message, mode, webResearch });
  }

  const sending = postMessage.isPending;
  const title = conversationTitle(
    conversation.data?.title ??
      conversation.data?.messages.find((message) => message.role === "user")
        ?.content,
  );

  return (
    <>
      <WidgetHeader
        title={title}
        onBack={onBack}
        action={
          <button
            type="button"
            aria-busy={creating || undefined}
            disabled={creating}
            onClick={onNew}
            className="relative rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-white/5 hover:text-foreground disabled:opacity-50"
          >
            <span className={creating ? "invisible" : undefined}>New</span>
            {creating ? (
              <SpinnerRing className="absolute inset-0 m-auto size-4 border-2" />
            ) : null}
          </button>
        }
      />
      <div
        ref={scrollerRef}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3"
      >
        {conversation.isLoading ? (
          <Spinner delay={150} className="py-6" />
        ) : null}
        {conversation.data?.messages.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Ask the agent to list, create, or update tasks.
          </p>
        ) : null}
        {conversation.data?.messages.map((message) => (
          <AgentMessage key={message.id} message={message} />
        ))}
        {working && liveText ? (
          <AgentMessage
            message={{
              id: "live",
              role: "assistant",
              content: liveText,
              toolCalls: null,
              citations: null,
            }}
          />
        ) : null}
        {working && !liveText ? (
          <p className="text-sm text-muted-foreground">Working…</p>
        ) : null}
        {awaiting ? (
          <div className="rounded-xl border border-border bg-surface px-3 py-2 text-sm">
            <p>Approve this step before anything is changed.</p>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              {(job.data?.pendingToolCalls ?? []).map((toolCall) => (
                <li key={toolCall.id}>
                  {toolCall.name} {JSON.stringify(toolCall.arguments)}
                  {(toolCall.sources ?? []).length > 0 ? (
                    <ul className="mt-1 space-y-1">
                      {toolCall.sources?.map((source) => (
                        <li key={source.url}>
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noreferrer"
                            className="break-all underline"
                          >
                            {source.title || source.url}
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
            <div className="mt-2 flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                loading={confirm.isPending}
                onClick={() => confirm.mutate("reject")}
              >
                Reject
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                loading={confirm.isPending}
                onClick={() => confirm.mutate("allow")}
              >
                Allow
              </Button>
              <Button
                type="button"
                size="sm"
                loading={confirm.isPending}
                onClick={() => confirm.mutate("approve")}
              >
                Approve
              </Button>
            </div>
          </div>
        ) : null}
        {job.data?.status === "failed" ? (
          <p className="text-sm text-destructive">
            {job.data.errorMessage ??
              job.data.run?.errorMessage ??
              "The run failed."}
          </p>
        ) : null}
      </div>
      <form onSubmit={onSubmit} className="border-t border-border p-3">
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
          rows={2}
          placeholder="Message"
          disabled={sending || working || awaiting}
          className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex rounded-md border border-border p-0.5 text-xs">
              {(["execute", "ask"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={mode === option}
                  disabled={sending || working || awaiting}
                  onClick={() => setMode(option)}
                  className={cn(
                    "rounded px-2 py-1 disabled:opacity-50",
                    mode === option
                      ? "bg-white text-neutral-950"
                      : "text-muted-foreground",
                  )}
                >
                  {option === "execute" ? "Execute" : "Ask"}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                role="switch"
                aria-checked={webResearch}
                onClick={() => setWebResearch((current) => !current)}
                className={cn(
                  "rounded px-2 py-1 text-xs",
                  webResearch
                    ? "bg-white text-neutral-950"
                    : "text-muted-foreground",
                )}
              >
                Web Research
              </button>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label="About Web Research"
                    className="rounded px-1 text-xs text-muted-foreground"
                  >
                    ?
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  Allows Todex AI to search the internet and use external
                  sources alongside your Todex workspace context. When disabled,
                  AI uses only Todex context.
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
          <Button
            type="submit"
            size="sm"
            loading={sending}
            disabled={working || awaiting || !draft.trim()}
          >
            Send
          </Button>
        </div>
      </form>
    </>
  );
}

function WidgetHeader({
  title,
  onBack,
  action,
}: {
  title: string;
  onBack?: () => void;
  action?: ReactNode;
}) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-1 border-b border-border px-2">
      {onBack ? (
        <button
          type="button"
          aria-label="Back to chats"
          onClick={onBack}
          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-white/5 hover:text-foreground"
        >
          <BackIcon />
        </button>
      ) : (
        <span className="w-2" />
      )}
      <h2 className="min-w-0 flex-1 truncate text-sm font-medium">{title}</h2>
      {action}
    </header>
  );
}

function AgentMessage({ message }: { message: AgentMessageView }) {
  if (message.role === "tool") return null;
  const names = toolNames(message.toolCalls);
  if (message.role !== "user" && !message.content.trim() && names.length === 0)
    return null;

  return (
    <div
      className={cn(
        "flex",
        message.role === "user" ? "justify-end" : "justify-start",
      )}
    >
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-3 py-2 text-sm",
          message.role === "user"
            ? "bg-white text-neutral-950"
            : "bg-surface text-foreground",
        )}
      >
        {message.content.trim() ? (
          <MessageBody
            content={message.content}
            citations={message.citations}
          />
        ) : null}
        {names.length > 0 ? (
          <p
            className={cn(
              "text-xs text-muted-foreground",
              message.content.trim() && "mt-1",
            )}
          >
            {names.join(", ")}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function useCreateConversation(onCreated: (conversationId: string) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => todexClient.agent.conversations.create(),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({
        queryKey: ["agent", "conversations"],
      });
      onCreated(created.id);
    },
    onError: (error) => toast.error(readError(error)),
  });
}

function conversationTitle(preview: string | null | undefined) {
  const text = preview?.replace(/\s+/g, " ").trim();
  if (!text) return "New chat";
  return text.length > 72 ? `${text.slice(0, 72)}…` : text;
}

function formatWhen(iso: string, timeFormat: TimeFormat) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return formatDayAndTime(date, timeFormat);
}

function toolNames(toolCalls: unknown) {
  if (!Array.isArray(toolCalls)) return [];
  return toolCalls.flatMap((call) => {
    if (!call || typeof call !== "object" || !("name" in call)) return [];
    return typeof call.name === "string" ? [call.name] : [];
  });
}

function readError(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong";
}

function BackIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
    >
      <path d="M15 6 9 12l6 6" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
    >
      <path d="M5 7h14M9 7V5h6v2M8 7l1 12h6l1-12" />
    </svg>
  );
}

function MessageBody({
  content,
  citations,
}: {
  content: string;
  citations: UrlCitation[] | null;
}) {
  const spans = citationSpans(content, citations ?? []);
  const unspanned = (citations ?? []).filter(
    (citation) =>
      citation.startIndex === undefined || citation.endIndex === undefined,
  );
  return (
    <div>
      {spans.length === 0 ? (
        <p className="whitespace-pre-wrap break-words">{content}</p>
      ) : (
        <p className="whitespace-pre-wrap break-words">
          {spans.map((span, index) =>
            span.url ? (
              <a
                key={index}
                href={span.url}
                target="_blank"
                rel="noreferrer"
                className="break-all underline"
              >
                {span.text}
              </a>
            ) : (
              <span key={index}>{span.text}</span>
            ),
          )}
        </p>
      )}
      {unspanned.length > 0 ? (
        <ul className="mt-2 space-y-1 text-xs">
          {unspanned.map((citation) => (
            <li key={citation.url}>
              <a
                href={citation.url}
                target="_blank"
                rel="noreferrer"
                className="break-all underline"
              >
                {citation.title || citation.url}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function citationSpans(content: string, citations: UrlCitation[]): TextSpan[] {
  const valid = citations
    .filter(
      (
        citation,
      ): citation is UrlCitation & { startIndex: number; endIndex: number } =>
        citation.url.length > 0 &&
        citation.startIndex !== undefined &&
        citation.endIndex !== undefined &&
        citation.startIndex >= 0 &&
        citation.endIndex > citation.startIndex &&
        citation.endIndex <= content.length,
    )
    .sort((left, right) => left.startIndex - right.startIndex);
  if (valid.length === 0) return [];
  const spans: TextSpan[] = [];
  let cursor = 0;
  for (const citation of valid) {
    if (citation.startIndex < cursor) continue;
    if (citation.startIndex > cursor) {
      spans.push({ text: content.slice(cursor, citation.startIndex) });
    }
    spans.push({
      text: content.slice(citation.startIndex, citation.endIndex),
      url: citation.url,
    });
    cursor = citation.endIndex;
  }
  if (cursor < content.length) spans.push({ text: content.slice(cursor) });
  return spans;
}

async function readJobEvents(
  jobId: string,
  lastSeq: { current: number },
  signal: AbortSignal,
  handlers: {
    onDelta: (text: string) => void;
    onResync: () => void;
  },
): Promise<void> {
  let failures = 0;
  while (!signal.aborted && failures < 4) {
    try {
      const response = await fetch(
        `${env.api.baseUrl}/v1/agent/jobs/${jobId}/events?after=${lastSeq.current}`,
        {
          credentials: "include",
          signal,
          headers: { Accept: "text/event-stream" },
        },
      );
      if (!response.ok || !response.body) throw new Error("stream");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let terminal = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";
        for (const chunk of chunks) {
          const parsed = readStreamEvent(chunk);
          if (!parsed) continue;
          if (parsed.event === "resync") {
            handlers.onResync();
            return;
          }
          if (parsed.seq !== undefined && parsed.seq <= lastSeq.current)
            continue;
          if (parsed.seq !== undefined) lastSeq.current = parsed.seq;
          if (parsed.event === "delta" && parsed.text)
            handlers.onDelta(parsed.text);
          if (
            parsed.event === "status" &&
            (parsed.status === "completed" ||
              parsed.status === "failed" ||
              parsed.status === "awaiting_confirmation")
          ) {
            terminal = true;
          }
        }
      }
      if (terminal || signal.aborted) return;
      failures += 1;
    } catch {
      if (signal.aborted) return;
      failures += 1;
    }
    if (failures >= 4) {
      handlers.onResync();
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

function readStreamEvent(chunk: string): {
  event: string;
  seq?: number;
  text?: string;
  status?: string;
} | null {
  let event = "message";
  const data: string[] = [];
  for (const line of chunk.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    if (line.startsWith("data:")) data.push(line.slice(5).trim());
  }
  try {
    const parsed = JSON.parse(data.join("\n")) as {
      text?: unknown;
      status?: unknown;
      seq?: unknown;
    };
    return {
      event,
      ...(typeof parsed.seq === "number" ? { seq: parsed.seq } : {}),
      ...(typeof parsed.text === "string" ? { text: parsed.text } : {}),
      ...(typeof parsed.status === "string" ? { status: parsed.status } : {}),
    };
  } catch {
    return null;
  }
}

interface CloseHandle {
  requestClose: (() => void) | null;
}

interface AgentMessageView {
  id: string;
  role: string;
  content: string;
  toolCalls: unknown;
  citations: UrlCitation[] | null;
}

interface UrlCitation {
  url: string;
  title: string;
  startIndex?: number;
  endIndex?: number;
}

interface TextSpan {
  text: string;
  url?: string;
}
