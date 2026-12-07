/** Video call hosts whose links get a "Join" button, with display names. */
const PROVIDERS: { host: RegExp; name: string }[] = [
  { host: /(^|\.)meet\.google\.com$/, name: "Google Meet" },
  { host: /(^|\.)zoom\.us$/, name: "Zoom" },
  { host: /(^|\.)teams\.(microsoft|live)\.com$/, name: "Teams" },
  { host: /(^|\.)webex\.com$/, name: "Webex" },
  { host: /(^|\.)whereby\.com$/, name: "Whereby" },
  { host: /(^|\.)meet\.jit\.si$/, name: "Jitsi" },
];

const URL_PATTERN = /https:\/\/[^\s"'<>)]+/g;

/** The first video call link in free text (a description or location). */
export function findMeetingUrl(text: string | null | undefined): string | null {
  for (const match of (text ?? "").matchAll(URL_PATTERN)) {
    const url = match[0].replace(/[.,;]+$/, "");
    if (meetingProvider(url)) return url;
  }
  return null;
}

/** "Zoom", "Google Meet"…, or null when the link isn't a known video call. */
export function meetingProvider(url: string): string | null {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  return PROVIDERS.find((provider) => provider.host.test(host))?.name ?? null;
}
