"use client";

import { Video } from "lucide-react";
import { findMeetingUrl, meetingProvider } from "@repo/api/todex";

/** "Join Zoom" etc. when the event has a video call link; nothing otherwise. */
export function JoinMeetingLink({
  meetingUrl,
  description,
  className = "",
}: {
  /** The link Google attached (Meet, or one in the location). */
  meetingUrl: string | null | undefined;
  /** Searched for a pasted call link when Google attached none. */
  description: string | null | undefined;
  className?: string;
}) {
  const url = meetingUrl || findMeetingUrl(description);
  if (!url) return null;
  const provider = meetingProvider(url);
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex h-8 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90 ${className}`}
    >
      <Video size={15} aria-hidden />
      {provider ? `Join ${provider}` : "Join meeting"}
    </a>
  );
}
