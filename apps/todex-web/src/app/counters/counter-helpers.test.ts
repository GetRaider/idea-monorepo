import { describe, expect, it } from "vitest";
import { formatCounterRule, TaskStatus } from "@repo/api/todex";
import type { Counter, CounterDay, Task, TaskWeekday } from "@repo/api/todex";

import {
  averageProgress,
  counterMove,
  dayLabel,
  dayState,
  endOfWeek,
  formatDateRange,
  formatLocalDate,
  formatMonth,
  groupBySection,
  joinNames,
  linkCandidates,
  dateWeekOffset,
  placeCounter,
  scheduleDraft,
  scheduleFromDraft,
  sectionMove,
  shiftMonth,
  weekSummary,
} from "./counter-helpers";

describe("scheduleDraft", () => {
  // 2026-11-27 is a Friday.
  const today = "2026-11-27";

  it("keeps the values of the current schedule", () => {
    expect(
      scheduleDraft(
        { frequency: "weekly", interval: 2, weekdays: ["MO", "WE"] },
        today,
      ),
    ).toMatchObject({
      frequency: "weekly",
      weekInterval: 2,
      weekdays: ["MO", "WE"],
    });
    expect(
      scheduleDraft({ frequency: "daily", interval: 3 }, today).dayInterval,
    ).toBe("3");
  });

  it("prefills the other repeat kinds from today", () => {
    expect(scheduleDraft({ frequency: "daily", interval: 1 }, today)).toEqual({
      frequency: "daily",
      dayInterval: "1",
      weekInterval: 1,
      weekdays: ["FR"],
      monthDay: "27",
    });
  });
});

describe("scheduleFromDraft", () => {
  const draft = scheduleDraft(
    { frequency: "daily", interval: 1 },
    "2026-11-27",
  );

  it("builds only the fields of the chosen repeat kind", () => {
    expect(scheduleFromDraft(draft)).toEqual({
      frequency: "daily",
      interval: 1,
    });
    expect(scheduleFromDraft({ ...draft, frequency: "weekly" })).toEqual({
      frequency: "weekly",
      interval: 1,
      weekdays: ["FR"],
    });
    expect(scheduleFromDraft({ ...draft, frequency: "monthly" })).toEqual({
      frequency: "monthly",
      monthDay: 27,
    });
  });

  it("is null while a value is missing or out of range", () => {
    expect(scheduleFromDraft({ ...draft, dayInterval: "" })).toBeNull();
    expect(
      scheduleFromDraft({ ...draft, frequency: "weekly", weekdays: [] }),
    ).toBeNull();
    expect(
      scheduleFromDraft({ ...draft, frequency: "monthly", monthDay: "32" }),
    ).toBeNull();
  });
});

describe("formatLocalDate", () => {
  it("never shifts the date by the viewer's time zone", () => {
    expect(formatLocalDate("2026-11-27", "en-US")).toBe("Fri, Nov 27");
  });
});

describe("dayLabel", () => {
  it("describes every mark on the day", () => {
    expect(
      dayLabel(day({ completed: 1, skipped: 1, failed: 2 }), "en-US"),
    ).toBe("Fri, Nov 27: 1 completed, 1 skipped, 2 failed");
    expect(dayLabel(day(), "en-US")).toBe("Fri, Nov 27: nothing logged");
    expect(dayLabel(day({ tracked: false }), "en-US")).toBe(
      "Fri, Nov 27: not scheduled",
    );
  });
});

describe("dayLabel with a skip", () => {
  it("shows the reason", () => {
    const skipped = day({
      skipped: 1,
      occurrences: [{ status: "skipped", skipReason: "Travelling" } as never],
    });
    expect(dayLabel(skipped, "en-US")).toBe(
      "Fri, Nov 27: 1 skipped (Travelling)",
    );
  });
});

describe("dayState", () => {
  it("fails a day on one fail and skips it when the rest is skipped", () => {
    expect(dayState(day({ fill: "partial", completed: 1, failed: 1 }))).toBe(
      "failed",
    );
    expect(dayState(day({ fill: "partial", completed: 1, skipped: 2 }))).toBe(
      "skipped",
    );
    expect(dayState(day({ fill: "partial", completed: 1 }))).toBe("partial");
    expect(dayState(day({ fill: "filled", completed: 1 }))).toBe("passed");
    expect(dayState(day())).toBe("none");
  });
});

describe("weekSummary", () => {
  it("counts scheduled days and those still to do", () => {
    const week = [
      day({ date: "2026-11-24", fill: "filled", completed: 1 }),
      day({ date: "2026-11-25", failed: 1 }),
      day({ date: "2026-11-26", tracked: false }),
      day({ date: "2026-11-27" }),
      day({ date: "2026-11-28", skipped: 1 }),
      day({ date: "2026-11-29" }),
    ];
    expect(weekSummary(counter({ week }))).toEqual({
      scheduled: 5,
      passed: 1,
      failed: 1,
      left: 2,
    });
  });
});

describe("months", () => {
  it("steps across years", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  });

  it("names the year only when it is another one", () => {
    expect(formatMonth("2026-12", "2026", "en-US")).toBe("December");
    expect(formatMonth("2025-12", "2026", "en-US")).toBe("December 2025");
  });

  it("counts days from the start of the week", () => {
    expect(dateWeekOffset("2026-11-30", "monday")).toBe(0);
    expect(dateWeekOffset("2026-11-29", "monday")).toBe(6);
    expect(dateWeekOffset("2026-11-29", "sunday")).toBe(0);
  });
});

describe("averageProgress", () => {
  it("averages progress over scheduled days up to today", () => {
    const half = counter({
      week: [
        day({ date: "2026-11-25", fill: "filled", completed: 1 }),
        day({ date: "2026-11-26", tracked: false }),
        day({ date: "2026-11-27" }),
        day({ date: "2026-11-28" }),
      ],
    });
    const full = counter({
      week: [day({ date: "2026-11-27", fill: "filled", completed: 1 })],
    });
    expect(averageProgress([half], "neutral")).toBe(50);
    expect(averageProgress([half, full], "neutral")).toBe(75);
  });

  it("counts a part-done day by its share and a skipped day as the account asks", () => {
    const mixed = counter({
      week: [
        day({ date: "2026-11-25", skipped: 1 }),
        day({ date: "2026-11-26", failed: 1 }),
        day({ date: "2026-11-27", fill: "partial", completed: 1, capacity: 2 }),
      ],
    });
    expect(averageProgress([mixed], "neutral")).toBe(25);
    expect(averageProgress([mixed], "failed")).toBe(17);
  });

  it("is null while nothing was scheduled", () => {
    expect(averageProgress([], "neutral")).toBeNull();
    expect(
      averageProgress(
        [counter({ week: [day({ date: "2026-11-28" })] })],
        "neutral",
      ),
    ).toBeNull();
  });
});

describe("weeks", () => {
  it("ends the week the day before it starts", () => {
    expect(endOfWeek("2026-11-27", "monday")).toBe("2026-11-29");
    expect(endOfWeek("2026-11-29", "monday")).toBe("2026-11-29");
    expect(endOfWeek("2026-11-30", "monday")).toBe("2026-12-06");
    expect(endOfWeek("2026-11-29", "sunday")).toBe("2026-12-05");
  });

  it("names a week by its first and last day", () => {
    expect(formatDateRange("2026-12-21", "2026-12-27")).toBe("21 – 27 Dec");
    expect(formatDateRange("2026-11-30", "2026-12-06")).toBe("30 Nov – 6 Dec");
  });
});

describe("formatCounterRule", () => {
  it("names the schedule", () => {
    const weekly = (weekdays: TaskWeekday[], interval = 1) =>
      formatCounterRule({
        target: 1,
        schedule: { frequency: "weekly", interval, weekdays },
      });
    expect(weekly(["MO", "WE"])).toBe("Once a day · Mon, Wed");
    expect(weekly(["FR", "TH", "WE", "TU", "MO"])).toBe(
      "Once a day · Weekdays",
    );
    expect(weekly(["MO"], 2)).toBe("Once a day · Every 2 weeks on Mon");
    expect(
      formatCounterRule({
        target: 3,
        schedule: { frequency: "daily", interval: 1 },
      }),
    ).toBe("3× a day · Daily");
  });
});

describe("groupBySection", () => {
  const sections = [section("morning", 0), section("career", 1024)];

  it("follows the section order and puts unsectioned Counters last", () => {
    const groups = groupBySection(
      [
        counter({ id: "free" }),
        counter({ id: "b", sectionId: "career" }),
        counter({ id: "a", sectionId: "morning" }),
        counter({ id: "gone", sectionId: "unknown" }),
      ],
      sections,
    );
    expect(
      groups.map((group) => [
        group.name,
        group.counters.map((item) => item.id),
      ]),
    ).toEqual([
      ["morning", ["a"]],
      ["career", ["b"]],
      ["No section", ["free", "gone"]],
    ]);
  });

  it("keeps empty sections", () => {
    expect(groupBySection([], sections).map((group) => group.id)).toEqual([
      "morning",
      "career",
      "none",
    ]);
  });
});

describe("joinNames", () => {
  it("reads as a sentence", () => {
    expect(joinNames(["Health"])).toBe("Health");
    expect(joinNames(["Health", "Growth"])).toBe("Health and Growth");
    expect(joinNames(["Health", "Growth", "Home"])).toBe(
      "Health, Growth and Home",
    );
  });
});

describe("sectionMove", () => {
  const sections = [section("a", 0), section("b", 1024), section("c", 2048)];

  it("takes the place of the section it is dropped on", () => {
    expect(sectionMove(sections, "c", "b")).toBe(512);
    expect(sectionMove(sections, "a", "b")).toBe(1536);
    expect(sectionMove(sections, "a", "c")).toBe(3072);
  });

  it("goes to the end without a target", () => {
    expect(sectionMove(sections, "a", null)).toBe(3072);
  });

  it("does nothing when the order would not change", () => {
    expect(sectionMove(sections, "a", "a")).toBeNull();
    expect(sectionMove(sections, "c", null)).toBeNull();
  });
});

describe("counterMove", () => {
  const [morning, career, none] = groupBySection(
    [
      counter({ id: "a", sectionId: "morning", position: 0 }),
      counter({ id: "b", sectionId: "morning", position: 1024 }),
      counter({ id: "c", sectionId: "morning", position: 2048 }),
      counter({ id: "free", position: 3072 }),
    ],
    [section("morning", 0), section("career", 1024)],
  );

  it("places a Counter between its new neighbours", () => {
    expect(counterMove(morning!, "c", "b")).toEqual({
      sectionId: "morning",
      position: 512,
    });
    expect(counterMove(morning!, "a", null)).toEqual({
      sectionId: "morning",
      position: 3072,
    });
  });

  it("changes the section when dropped into another one", () => {
    expect(counterMove(career!, "a", null)).toEqual({
      sectionId: "career",
      position: 0,
    });
    expect(counterMove(none!, "a", "free")).toEqual({
      sectionId: null,
      position: 2048,
    });
  });

  it("does nothing when the order would not change", () => {
    expect(counterMove(morning!, "a", "a")).toBeNull();
    expect(counterMove(morning!, "a", "b")).toBeNull();
    expect(counterMove(morning!, "c", null)).toBeNull();
  });
});

describe("placeCounter", () => {
  it("moves and re-sorts the list at once", () => {
    const list = [
      counter({ id: "a", position: 0 }),
      counter({ id: "b", position: 1024 }),
    ];
    expect(
      placeCounter(list, "b", { sectionId: "career", position: -1024 }).map(
        (item) => [item.id, item.sectionId],
      ),
    ).toEqual([
      ["b", "career"],
      ["a", null],
    ]);
  });
});

describe("linkCandidates", () => {
  const tasks = [
    task({ id: "plain", summary: "Weekly review", taskKey: "T-1" }),
    task({ id: "done", summary: "Old review", status: TaskStatus.DONE }),
    task({
      id: "series-done",
      summary: "Gym",
      seriesId: "series",
      status: TaskStatus.DONE,
    }),
    task({ id: "series-open", summary: "Gym", seriesId: "series" }),
    task({ id: "cancelled", status: TaskStatus.CANCELLED }),
  ];

  it("offers open Tasks and one entry per series", () => {
    expect(linkCandidates(tasks, [], "").map((item) => item.id)).toEqual([
      "plain",
      "series-open",
    ]);
  });

  it("hides what is already linked and filters by name or key", () => {
    const links = [{ taskId: null, seriesId: "series" }];
    expect(linkCandidates(tasks, links, "t-1").map((item) => item.id)).toEqual([
      "plain",
    ]);
    expect(linkCandidates(tasks, links, "gym")).toEqual([]);
  });
});

function counter(overrides: Partial<Counter> = {}): Counter {
  return {
    id: "counter",
    name: "Gym",
    sectionId: null,
    color: "#B8A4D1",
    spaceIds: [],
    countsAnyTask: false,
    position: 0,
    schedule: { frequency: "daily", interval: 1 },
    target: 3,
    timeZone: "UTC",
    showInToday: true,
    status: "active",
    today: "2026-11-27",
    progress: {
      today: { completed: 1, target: 3 },
      nextDate: "2026-11-28",
    },
    pendingChange: null,
    stats: { totalDays: 0, streak: 0, bestStreak: 0 },
    week: [],
    ...overrides,
  };
}

function section(id: string, position: number) {
  return { id, name: id, position };
}

function day(overrides: Partial<CounterDay> = {}): CounterDay {
  return {
    date: "2026-11-27",
    tracked: true,
    loggable: true,
    fill: "empty",
    capacity: 1,
    completed: 0,
    skipped: 0,
    failed: 0,
    canComplete: false,
    occurrences: [],
    ...overrides,
  };
}

function task(overrides: Partial<Task>): Task {
  return {
    id: "task",
    summary: "Task",
    taskKey: "T-9",
    status: TaskStatus.TODO,
    seriesId: null,
    ...overrides,
  } as Task;
}
