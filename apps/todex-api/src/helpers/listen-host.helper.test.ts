import { describe, expect, it } from "vitest";

import { listenHost } from "./listen-host.helper";

describe("listenHost", () => {
  it.each(["http://localhost:8091", "http://127.0.0.1:8091"])(
    "keeps %s on this computer",
    (url) => expect(listenHost(url)).toBe("127.0.0.1"),
  );

  it.each(["http://192.168.1.5:8091", "https://api.example.com"])(
    "opens %s to the network",
    (url) => expect(listenHost(url)).toBeUndefined(),
  );
});
