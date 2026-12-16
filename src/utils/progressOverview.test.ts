import { afterEach, describe, expect, it, vi } from "vitest";
import { periodToDateRange } from "./progressOverview";

const calendarDays = (start: Date, end: Date) => {
  const first = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.round((last.getTime() - first.getTime()) / 86_400_000) + 1;
};

describe("periodToDateRange", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("cada periodo cubre exactamente sus días, contando hoy, de principio a fin", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 16, 10, 30));

    for (const [preset, days] of [
      ["7d", 7],
      ["30d", 30],
      ["90d", 90],
    ] as const) {
      const { start, end } = periodToDateRange(preset);
      expect(calendarDays(start!, end!), preset).toBe(days);
      expect([start!.getHours(), start!.getMinutes()], preset).toEqual([0, 0]);
      expect(end, preset).toEqual(new Date(2026, 11, 16, 23, 59, 59, 999));
    }
    expect(periodToDateRange("7d").start).toEqual(new Date(2026, 11, 10));
  });

  it("todo el historial no tiene límites", () => {
    expect(periodToDateRange("all")).toEqual({});
  });
});
