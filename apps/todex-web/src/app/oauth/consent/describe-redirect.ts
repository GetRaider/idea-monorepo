export function describeRedirect(redirectUri: string): RedirectInfo {
  const value = redirectUri.trim();
  if (!value) return unknownRedirect();
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return unknownRedirect();
  }
  const protocol = url.protocol.toLowerCase();
  if (blockedProtocols.has(protocol)) return unknownRedirect();
  const hostname = url.hostname.toLowerCase();
  if (
    (protocol === "http:" || protocol === "https:") &&
    localHosts.has(hostname)
  ) {
    return { kind: "local", label: "An app on this computer" };
  }
  if (protocol === "https:") {
    return { kind: "web", label: url.hostname };
  }
  if (protocol === "http:") return unknownRedirect();
  const scheme = protocol.endsWith(":") ? protocol.slice(0, -1) : protocol;
  if (!/^[a-z][a-z0-9+.-]*$/.test(scheme)) return unknownRedirect();
  return { kind: "app", label: `${scheme}://` };
}

function unknownRedirect(): RedirectInfo {
  return { kind: "unknown", label: "an unknown destination" };
}

const localHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

const blockedProtocols = new Set([
  "javascript:",
  "data:",
  "vbscript:",
  "blob:",
  "file:",
]);

type RedirectInfo =
  | { kind: "web"; label: string }
  | { kind: "local"; label: string }
  | { kind: "app"; label: string }
  | { kind: "unknown"; label: string };
