import { describe, expect, it } from "vitest";

import { isCrossSiteWrite } from "./cross-site-guard";

const webOrigin = "http://localhost:3002";

const cases: CrossSiteCase[] = [
  {
    name: "allows GET even from another site",
    input: {
      method: "GET",
      path: "/v1/calendar/events",
      secFetchSite: "cross-site",
      origin: "https://evil.example",
    },
    reject: false,
  },
  {
    name: "allows HEAD even from another site",
    input: {
      method: "HEAD",
      path: "/v1/calendar/events",
      secFetchSite: "cross-site",
      origin: "https://evil.example",
    },
    reject: false,
  },
  {
    name: "allows OPTIONS even from another site",
    input: {
      method: "OPTIONS",
      path: "/v1/calendar/events",
      secFetchSite: "cross-site",
      origin: "https://evil.example",
    },
    reject: false,
  },
  {
    name: "skips /api/auth writes",
    input: {
      method: "POST",
      path: "/api/auth/sign-in/email",
      secFetchSite: "cross-site",
      origin: "https://evil.example",
    },
    reject: false,
  },
  {
    name: "skips /mcp writes",
    input: {
      method: "POST",
      path: "/mcp",
      secFetchSite: "cross-site",
      origin: "https://evil.example",
    },
    reject: false,
  },
  {
    name: "skips /.well-known writes",
    input: {
      method: "POST",
      path: "/.well-known/oauth-authorization-server",
      secFetchSite: "cross-site",
      origin: "https://evil.example",
    },
    reject: false,
  },
  {
    name: "rejects a cross-site write on /v1",
    input: {
      method: "POST",
      path: "/v1/calendar/events",
      secFetchSite: "cross-site",
      origin: webOrigin,
    },
    reject: true,
  },
  {
    name: "rejects a cross-site write with no Origin",
    input: {
      method: "POST",
      path: "/v1/calendar/events?x=1",
      secFetchSite: "cross-site",
    },
    reject: true,
  },
  {
    name: "rejects a same-site write whose Origin is not the web app",
    input: {
      method: "POST",
      path: "/v1/calendar/events",
      secFetchSite: "same-site",
      origin: "http://localhost:9999",
    },
    reject: true,
  },
  {
    name: "rejects a write whose Origin is not the web app",
    input: {
      method: "POST",
      path: "/v1/calendar/events",
      origin: "https://evil.example",
    },
    reject: true,
  },
  {
    name: "rejects a write with an unrecognized Sec-Fetch-Site and a foreign Origin",
    input: {
      method: "PUT",
      path: "/v1/calendar/events/1",
      secFetchSite: "cross-origin",
      origin: "https://evil.example",
    },
    reject: true,
  },
  {
    name: "rejects Origin null",
    input: {
      method: "POST",
      path: "/v1/calendar/events",
      origin: "null",
    },
    reject: true,
  },
  {
    name: "allows a same-origin write from the web app",
    input: {
      method: "POST",
      path: "/v1/calendar/events",
      secFetchSite: "same-origin",
      origin: webOrigin,
    },
    reject: false,
  },
  {
    name: "allows a same-site write with no Origin",
    input: {
      method: "PATCH",
      path: "/v1/calendar/events/1",
      secFetchSite: "same-site",
    },
    reject: false,
  },
  {
    name: "allows Sec-Fetch-Site none from the web app",
    input: {
      method: "DELETE",
      path: "/v1/calendar/events/1",
      secFetchSite: "none",
      origin: webOrigin,
    },
    reject: false,
  },
  {
    name: "allows a write with neither browser header",
    input: {
      method: "POST",
      path: "/v1/calendar/events",
    },
    reject: false,
  },
];

describe("isCrossSiteWrite", () => {
  it.each(cases)("$name", ({ input, reject }) => {
    expect(isCrossSiteWrite({ webOrigin, ...input })).toBe(reject);
  });
});

interface CrossSiteCase {
  name: string;
  input: {
    method: string;
    path: string;
    secFetchSite?: string;
    origin?: string;
  };
  reject: boolean;
}
