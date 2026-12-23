/** Where to go after sign-in. Only paths on this site, so a link cannot send the user elsewhere. */
export function nextPath(next: string | null): string {
  if (!next?.startsWith("/")) return DEFAULT_PATH;
  try {
    const url = new URL(next, PLACEHOLDER_ORIGIN);
    const isOnThisSite =
      url.origin === PLACEHOLDER_ORIGIN && !url.pathname.startsWith("//");
    if (!isOnThisSite) return DEFAULT_PATH;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return DEFAULT_PATH;
  }
}

const DEFAULT_PATH = "/overview";
const PLACEHOLDER_ORIGIN = "http://next-path.invalid";
