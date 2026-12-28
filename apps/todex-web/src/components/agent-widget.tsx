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
import { ArrowUp } from "lucide-react";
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

import {
  ChevronIcon,
  CloseIcon,
  GlobeIcon,
  MessageSquareIcon,
  PlusIcon,
  SparkleIcon,
  TrashIcon,
} from "@components/icons";
import { SegmentedControl } from "@components/segmented-control";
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
import { groupConversations } from "./agent-conversations";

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
          onBack={() => setConversationId(null)}
          onClose={toggle}
        />
      ) : (
        <AgentConversationList
          creating={createConversation.isPending}
          onOpen={setConversationId}
          onNew={() => createConversation.mutate()}
          onClose={toggle}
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
      aria-label="Todex AI"
      className="fixed right-4 top-[4.25rem] z-[4000] flex h-[min(27.5rem,calc(100vh-5.5rem))] w-[380px] max-w-[calc(100vw-2rem)] origin-top-right flex-col overflow-hidden rounded-2xl border border-[#232327] bg-[#0b0b0d] px-1.5 pb-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.73)] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:slide-in-from-top-4 data-[state=closed]:slide-out-to-top-4 duration-base ease-out-soft data-[state=closed]:ease-in-soft fill-mode-both motion-reduce:animate-none"
    >
      {children}
    </section>
  );
}

function AgentConversationList({
  creating,
  onOpen,
  onNew,
  onClose,
}: {
  creating: boolean;
  onOpen: (conversationId: string) => void;
  onNew: () => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const timeFormat = useTimeFormat();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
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
  const groups = groupConversations(
    conversations.data ?? [],
    query,
    new Date(),
  );

  return (
    <>
      <WidgetHeader
        title="Todex AI"
        leading={<SparkleIcon size={15} className="ml-1.5 text-[#c9b8f5]" />}
        onClose={onClose}
        action={
          <Button
            size="sm"
            variant="secondary"
            loading={creating}
            onClick={onNew}
          >
            <PlusIcon size={13} />
            New chat
          </Button>
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto rounded-[10px] border border-[#222226] bg-[#141416] p-3">
        {conversations.isLoading ? (
          <Spinner delay={150} className="py-6" />
        ) : null}
        {conversations.isError ? (
          <p className="px-2 py-6 text-center text-sm text-destructive">
            {readError(conversations.error)}
          </p>
        ) : null}
        {conversations.data?.length === 0 ? <AgentIntro /> : null}
        {conversations.data && conversations.data.length > 0 ? (
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search chats…"
            aria-label="Search chats"
            className="mb-1 w-full rounded-lg border border-[#26262b] bg-[#0b0b0d] px-[11px] py-2 text-[13px] outline-none placeholder:text-[#6f6f76] focus:border-white/20"
          />
        ) : null}
        {query.trim() && groups.length === 0 ? (
          <p className="py-8 text-center text-[12.5px] text-[#6f6f76]">
            No chats match “{query.trim()}”
          </p>
        ) : null}
        {groups.map((group) => (
          <section key={group.title} aria-label={group.title}>
            <h3 className="px-1.5 pb-1.5 pt-3 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#6f6f76]">
              {group.title}
            </h3>
            <ul>
              {group.conversations.map((conversation) => (
                <li
                  key={conversation.id}
                  className="group/chat flex items-center rounded-[9px] pr-1.5 hover:bg-[#1c1c20]"
                >
                  <button
                    type="button"
                    onClick={() => onOpen(conversation.id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[9px] px-2 py-[9px] text-left outline-none focus-visible:ring-2 focus-visible:ring-white/30"
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-white/[0.06] bg-white/[0.03] text-[#c9b8f5]">
                      <MessageSquareIcon size={14} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                      <span className="truncate text-[13px] font-medium leading-tight">
                        {conversationTitle(
                          conversation.title ?? conversation.preview,
                        )}
                      </span>
                      <span className="text-[11.5px] leading-tight text-[#8d8d93]">
                        {formatWhen(conversation.updatedAt, timeFormat)}
                      </span>
                    </span>
                  </button>
                  {confirmId === conversation.id ? (
                    <button
                      type="button"
                      aria-busy={deleting || undefined}
                      disabled={deleting}
                      onClick={() => remove.mutate(conversation.id)}
                      className="relative shrink-0 rounded-md px-2 py-1 text-xs text-destructive hover:bg-white/5"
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
                      className={cn(
                        headerButtonClassName,
                        "opacity-0 focus-visible:opacity-100 group-hover/chat:opacity-100 pointer-coarse:opacity-100",
                      )}
                    >
                      <TrashIcon size={14} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

function AgentIntro() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-3 py-4 text-center text-[12.5px] leading-[1.55] text-[#8d8d93] [&_b]:font-semibold [&_b]:text-foreground">
      <span aria-hidden className="ai-orb ai-orb-lg mb-1" />
      <b className="text-sm">What should we work on?</b>
      <p>
        <b>Ask</b> answers questions and changes nothing. <b>Agent</b> can
        create and edit tasks, docs and events, and asks before every change.{" "}
        <b>Web search</b> adds sources from the web for wider research.
      </p>
    </div>
  );
}

function AgentThread({
  conversationId,
  onBack,
  onClose,
}: {
  conversationId: string;
  onBack: () => void;
  onClose: () => void;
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
    if (!message || locked) return;
    postMessage.mutate({ message, mode, webResearch });
  }

  const sending = postMessage.isPending;
  const locked = sending || working || awaiting;
  const title = conversationTitle(
    conversation.data?.title ??
      conversation.data?.messages.find((message) => message.role === "user")
        ?.content,
  );

  return (
    <>
      <WidgetHeader
        title={title}
        leading={
          <button
            type="button"
            aria-label="Back to chats"
            onClick={onBack}
            className={headerButtonClassName}
          >
            <ChevronIcon size={14} className="rotate-180" />
          </button>
        }
        onClose={onClose}
      />
      <div
        ref={scrollerRef}
        className="min-h-0 flex-1 space-y-2.5 overflow-y-auto rounded-t-[10px] border border-b-0 border-[#222226] bg-[#141416] p-3.5"
      >
        {conversation.isLoading ? (
          <Spinner delay={150} className="py-6" />
        ) : null}
        {conversation.data?.messages.length === 0 ? <AgentIntro /> : null}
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
          <p className="flex items-center gap-3 px-1 py-2 text-[13px] text-[#8d8d93]">
            <span aria-hidden className="ai-orb" />
            Working…
          </p>
        ) : null}
        {awaiting ? (
          <div className="rounded-xl border border-[#26262b] bg-[#0b0b0d] px-3 py-2.5 text-[13px]">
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
      <form
        onSubmit={onSubmit}
        className="flex flex-col gap-2 rounded-b-[10px] border border-[#222226] bg-[#141416] p-2.5"
      >
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
          rows={2}
          aria-label="Message"
          placeholder={
            mode === "execute" ? "Tell Todex AI what to do…" : "Ask Todex AI…"
          }
          disabled={locked}
          className="w-full resize-none rounded-[10px] border border-[#26262b] bg-[#0b0b0d] px-[11px] py-[9px] text-[13px] outline-none placeholder:text-[#6f6f76] focus:border-white/20 disabled:opacity-50"
        />
        <div className="flex items-center gap-1.5">
          <SegmentedControl
            label="Mode"
            options={MODE_OPTIONS}
            value={mode}
            disabled={locked}
            onChange={setMode}
          />
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                role="switch"
                aria-checked={webResearch}
                onClick={() => setWebResearch((current) => !current)}
                className={cn(
                  "inline-flex h-[26px] items-center gap-[5px] whitespace-nowrap rounded-[7px] border px-[9px] text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/30",
                  webResearch
                    ? "border-[#2f4a6b] bg-[#16233a] text-[#9cc2f0]"
                    : "border-[#26262b] text-[#8d8d93] hover:text-foreground",
                )}
              >
                <GlobeIcon size={12} />
                Web search
              </button>
            </TooltipTrigger>
            <TooltipContent>Search the web for wider research</TooltipContent>
          </Tooltip>
          <button
            type="submit"
            aria-label="Send"
            aria-busy={sending || undefined}
            disabled={locked || !draft.trim()}
            className="primary-noise ml-auto grid size-[30px] shrink-0 place-items-center rounded-[9px] outline-none focus-visible:ring-2 focus-visible:ring-white/30 disabled:opacity-40"
          >
            {sending ? (
              <SpinnerRing className="size-3.5 border-2" />
            ) : (
              <ArrowUp size={14} strokeWidth={2.25} />
            )}
          </button>
        </div>
      </form>
    </>
  );
}

function WidgetHeader({
  title,
  leading,
  action,
  onClose,
}: {
  title: string;
  leading: ReactNode;
  action?: ReactNode;
  onClose: () => void;
}) {
  return (
    <header className="flex min-h-[46px] shrink-0 items-center gap-2 px-1">
      {leading}
      <h2 className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">
        {title}
      </h2>
      {action}
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className={headerButtonClassName}
      >
        <CloseIcon size={18} />
      </button>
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
        "rounded-xl px-3 py-2.5 text-[13px]",
        message.role === "user" ? "ml-10 bg-[#232327]" : "bg-[#1f2430]",
      )}
    >
      {message.content.trim() ? (
        <MessageBody content={message.content} citations={message.citations} />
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
  );
}

const headerButtonClassName =
  "grid size-[26px] shrink-0 place-items-center rounded-[7px] text-[#6f6f76] outline-none transition-colors hover:bg-[#1f1f23] hover:text-foreground focus-visible:ring-2 focus-visible:ring-white/30";

const MODE_OPTIONS = [
  {
    value: "ask" as const,
    label: "Ask",
    icon: <MessageSquareIcon size={12} />,
  },
  {
    value: "execute" as const,
    label: "Agent",
    icon: <SparkleIcon size={12} />,
  },
];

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
