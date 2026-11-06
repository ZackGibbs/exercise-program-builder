import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  clearEvents,
  EVENT_NAMES,
  recentEvents,
  setSink,
  track,
  type AnalyticsEvent,
} from "../src/analytics/events.ts";
import { resetFlags, setFlags } from "../src/config/flags.ts";

beforeEach(() => {
  clearEvents();
  setSink(null);
});
afterEach(() => {
  resetFlags();
  setSink(null);
});

describe("the event vocabulary", () => {
  test("matches the list in MONETIZATION.md exactly", () => {
    expect(EVENT_NAMES).toEqual([
      "program_created",
      "template_loaded",
      "exercise_swapped",
      "gap_fixed",
      "program_copied",
      "program_shared",
      "email_captured",
      "outbound_link_clicked",
    ]);
  });
});

describe("track", () => {
  test("records the event and its props", () => {
    track("template_loaded", { days: 3 });
    expect(recentEvents()).toEqual([{ name: "template_loaded", props: { days: 3 } }]);
  });

  test("passes the event to a registered sink", () => {
    const sink = vi.fn();
    setSink(sink);
    track("program_copied", { days: 2 });
    expect(sink).toHaveBeenCalledWith({ name: "program_copied", props: { days: 2 } });
  });

  test("has no sink by default, so nothing leaves the page", () => {
    expect(() => track("program_copied")).not.toThrow();
    expect(recentEvents()).toHaveLength(1);
  });

  test("records nothing while the analytics flag is off", () => {
    const sink = vi.fn();
    setSink(sink);
    setFlags({ analytics: false });
    track("program_copied");
    expect(sink).not.toHaveBeenCalled();
    expect(recentEvents()).toEqual([]);
  });

  test("cannot be broken by a sink that throws", () => {
    setSink(() => {
      throw new Error("sink down");
    });
    expect(() => track("gap_fixed", { group: "abs" })).not.toThrow();
    expect(recentEvents()).toHaveLength(1);
  });
});

describe("what an event may carry", () => {
  test("drops props that look like personal data, and keeps the rest", () => {
    track("email_captured", { email: "a@b.com", source: "panel" });
    expect(recentEvents()[0]?.props).toEqual({ source: "panel" });
  });

  test.each(["email", "name", "address", "phone", "user", "id"])(
    "drops a prop called %s",
    (key) => {
      track("program_shared", { [key]: "x", days: 3 });
      expect(recentEvents()[0]?.props).toEqual({ days: 3 });
    },
  );

  test("drops a prop whose key merely contains a personal word", () => {
    track("program_shared", { userEmail: "a@b.com", days: 3 });
    expect(recentEvents()[0]?.props).toEqual({ days: 3 });
  });

  test("keeps a group id, which happens to be data and not personal", () => {
    track("gap_fixed", { group: "quads" });
    expect(recentEvents()[0]?.props).toEqual({ group: "quads" });
  });

  test("drops values that are not strings, numbers, or booleans", () => {
    const props = { good: 1, bad: { a: 1 }, worse: [1], none: null } as never;
    track("program_created", props);
    expect(recentEvents()[0]?.props).toEqual({ good: 1 });
  });

  test("records an event with no props at all", () => {
    track("program_created");
    expect(recentEvents()[0]).toEqual({ name: "program_created", props: {} });
  });
});

describe("the buffer", () => {
  test("is capped so it cannot grow without bound", () => {
    for (let i = 0; i < 120; i += 1) track("program_copied", { i });
    expect(recentEvents().length).toBeLessThanOrEqual(50);
  });

  test("keeps the most recent events", () => {
    for (let i = 0; i < 60; i += 1) track("program_copied", { i });
    const events: AnalyticsEvent[] = recentEvents();
    expect(events[events.length - 1]?.props).toEqual({ i: 59 });
  });

  test("hands back a copy, not the live buffer", () => {
    track("program_created");
    recentEvents().length = 0;
    expect(recentEvents()).toHaveLength(1);
  });
});
