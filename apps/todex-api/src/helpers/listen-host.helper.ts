const LOOPBACK_HOSTS = ["localhost", "127.0.0.1"];

/**
 * An API addressed as localhost answers only this computer. Any other address
 * listens on every network interface.
 */
export function listenHost(apiBaseUrl: string): string | undefined {
  const { hostname } = new URL(apiBaseUrl);
  return LOOPBACK_HOSTS.includes(hostname) ? "127.0.0.1" : undefined;
}
