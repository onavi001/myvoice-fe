import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProgressData } from "../models/Progress";
import { computePersonalRecords, periodToDateRange } from "./progressOverview";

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

describe("computePersonalRecords con kg y lb", () => {
  const record = (id: string, exerciseName: string, weight: number, weightUnit: "kg" | "lb") =>
    ({
      _id: id,
      userId: "u",
      routineId: "r",
      routineName: "R",
      dayId: "d",
      dayName: "D",
      exerciseId: `e-${exerciseName}`,
      exerciseName,
      sets: 3,
      reps: 8,
      repsUnit: "count",
      weightUnit,
      weight,
      notes: "",
      date: "2026-12-01T10:00:00.000Z",
      completed: true,
    }) as ProgressData;

  it("compara el peso real: 50 lb no supera a 40 kg", () => {
    const [best] = computePersonalRecords([record("kg", "Press", 40, "kg"), record("lb", "Press", 50, "lb")]);
    expect(best).toMatchObject({ weight: 40, weightUnit: "kg" });
  });

  it("junta el mismo ejercicio escrito distinto y guarda las reps de la mejor marca", () => {
    const heavier = { ...record("b", "press", 40, "kg"), reps: 6 };
    const records = computePersonalRecords([record("a", "Press", 40, "kg"), heavier, record("c", "Préss", 35, "kg")]);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ weight: 40, reps: 8 });
  });

  it("ordena los récords por el peso real y los muestra en su unidad", () => {
    const records = computePersonalRecords([record("a", "Remo", 100, "lb"), record("b", "Sentadilla", 50, "kg")]);
    expect(records.map((r) => [r.exerciseName, r.weight, r.weightUnit])).toEqual([
      ["Sentadilla", 50, "kg"],
      ["Remo", 100, "lb"],
    ]);
  });
});
