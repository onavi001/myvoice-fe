import { describe, expect, it } from "vitest";
import type { ProgressData } from "../models/Progress";
import { buildWeeklySummary, weeklySummaryMessage } from "./weeklySummary";

let n = 0;
const entry = (date: Date, exerciseName: string, extra: Partial<ProgressData> = {}): ProgressData =>
  ({
    _id: `p${++n}`,
    userId: "u1",
    routineId: "r1",
    routineName: "Rutina",
    dayId: "d1",
    dayName: "Día 1",
    exerciseId: "e1",
    exerciseName,
    sets: 3,
    reps: 10,
    repsUnit: "count",
    weightUnit: "kg",
    weight: 20,
    notes: "",
    date: date.toISOString(),
    completed: true,
    ...extra,
  }) as ProgressData;

// Jueves 31 de diciembre de 2026: la semana va del lunes 28 al domingo 3.
const NOW = new Date(2026, 11, 31, 20, 0);
const d = (month: number, day: number, hour = 10) => new Date(2026, month, day, hour);

describe("buildWeeklySummary", () => {
  it("cuenta días, ejercicios y récords de esta semana y la compara con la anterior", () => {
    const progress = [
      // Semana pasada (21-27 dic): 2 días, 3 ejercicios.
      entry(d(11, 22), "Sentadilla", { weight: 20 }),
      entry(d(11, 22), "Plancha", { reps: 30, repsUnit: "seconds", weight: 0 }),
      entry(d(11, 24), "Sentadilla", { weight: 22.5 }),
      // Esta semana: 3 días, 4 ejercicios; récord en sentadilla y en plancha.
      entry(d(11, 28), "Sentadilla", { weight: 25 }),
      entry(d(11, 28), "Plancha", { reps: 40, repsUnit: "seconds", weight: 0 }),
      entry(d(11, 29), "Flexiones", { weight: 0 }),
      entry(d(11, 31, 8), "Sentadilla", { weight: 25 }),
      // No cuentan: sin completar, o de una semana anterior.
      entry(d(11, 30), "Remo", { completed: false }),
      entry(d(11, 10), "Remo"),
    ];
    const summary = buildWeeklySummary(progress, NOW);
    expect(summary.thisWeek).toEqual({ trainedDays: 3, exercisesDone: 4 });
    expect(summary.lastWeek).toEqual({ trainedDays: 2, exercisesDone: 3 });
    expect(summary.records.map((r) => [r.exerciseName, r.value])).toEqual([
      ["Sentadilla", "25 kg × 10"],
      ["Plancha", "40 s"],
    ]);
    expect(summary.daysLeft).toBe(4);
    expect(summary.hasHistory).toBe(true);
  });

  it("sin entrenos nunca no tiene historial", () => {
    expect(buildWeeklySummary([], NOW).hasHistory).toBe(false);
  });
});

describe("weeklySummaryMessage", () => {
  const base = { records: [], hasHistory: true, daysLeft: 4 };
  const msg = (thisDays: number, lastDays: number, daysLeft = 4) =>
    weeklySummaryMessage({
      ...base,
      daysLeft,
      thisWeek: { trainedDays: thisDays, exercisesDone: thisDays * 3 },
      lastWeek: { trainedDays: lastDays, exercisesDone: lastDays * 3 },
    });

  it("anima según cómo va la semana, sin regañar", () => {
    expect(msg(3, 2)).toBe("¡1 día más que la semana pasada! Vas mejorando.");
    expect(msg(4, 1)).toBe("¡3 días más que la semana pasada! Vas mejorando.");
    expect(msg(2, 2)).toBe("Igual que la semana pasada: mantienes el ritmo.");
    expect(msg(1, 3)).toBe("La semana pasada fueron 3 días. Te quedan 4 días para llegar.");
    expect(msg(1, 3, 1)).toBe("La semana pasada fueron 3 días. Hoy todavía puedes sumar uno.");
    expect(msg(0, 0)).toBe("Aún no has entrenado esta semana. Cualquier día cuenta.");
    expect(msg(2, 0)).toBe("¡Volviste a entrenar esta semana! Sigue así.");
  });
});
