import { describe, expect, it } from "vitest";

import { findMeetingUrl, meetingProvider } from "@repo/api/todex";

import { readGoogleEvent } from "./google-calendar.map";

describe("findMeetingUrl", () => {
  it("finds a video call link in free text", () => {
    expect(
      findMeetingUrl(
        "Agenda below.\nJoin: https://us02web.zoom.us/j/123?pwd=x ok",
      ),
    ).toBe("https://us02web.zoom.us/j/123?pwd=x");
    expect(
      findMeetingUrl('<a href="https://meet.google.com/abc-defg-hij">Meet</a>'),
    ).toBe("https://meet.google.com/abc-defg-hij");
  });

  it("ignores other links and empty text", () => {
    expect(findMeetingUrl("Docs: https://example.com/zoom.us")).toBeNull();
    expect(findMeetingUrl("")).toBeNull();
    expect(findMeetingUrl(null)).toBeNull();
  });
});

describe("meetingProvider", () => {
  it("names known providers", () => {
    expect(meetingProvider("https://meet.google.com/abc")).toBe("Google Meet");
    expect(meetingProvider("https://teams.microsoft.com/l/meetup-join/1")).toBe(
      "Teams",
    );
    expect(meetingProvider("https://zoom.us/j/1")).toBe("Zoom");
  });
});

describe("readGoogleEvent meeting link", () => {
  const base = {
    id: "g1",
    summary: "Sync",
    start: { dateTime: "2032-01-01T10:00:00Z", timeZone: "UTC" },
    end: { dateTime: "2032-01-01T11:00:00Z", timeZone: "UTC" },
  };

  it("takes Google's Meet link, then a video entry point, then the location", () => {
    expect(
      readGoogleEvent({ ...base, hangoutLink: "https://meet.google.com/a-b-c" })
        ?.meetingUrl,
    ).toBe("https://meet.google.com/a-b-c");
    expect(
      readGoogleEvent({
        ...base,
        conferenceData: {
          entryPoints: [
            { entryPointType: "phone", uri: "tel:+1" },
            { entryPointType: "video", uri: "https://zoom.us/j/9" },
          ],
        },
      })?.meetingUrl,
    ).toBe("https://zoom.us/j/9");
    expect(
      readGoogleEvent({ ...base, location: "Room 4 / https://zoom.us/j/7" })
        ?.meetingUrl,
    ).toBe("https://zoom.us/j/7");
    expect(readGoogleEvent(base)?.meetingUrl).toBeNull();
  });
});
