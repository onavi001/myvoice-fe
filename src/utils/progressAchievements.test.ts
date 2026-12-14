import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProgressData } from "../models/Progress";
import type { RoutineData } from "../models/Routine";
import { computeActivityStreaks } from "./planStreak";
import { buildAchievementStats, buildCoachAchievementStats, buildProgressAchievements } from "./progressAchievements";
import { trainingDateKeysFromProgress } from "./progressSessions";

const routine = {
  _id: "r1",
  name: "Fuerza",
  days: [{ _id: "d1", dayName: "Lunes", exercises: ["a", "b", "c"].map((id) => ({ _id: id, completed: false })) }],
} as unknown as RoutineData;

/** Un solo ejercicio (de tres) registrado ese día de junio de 2026: hay actividad, no una sesión completa. */
const oneExercise = (day: number): ProgressData =>
  ({
    _id: `p${day}`,
    routineId: "r1",
    dayId: "d1",
    exerciseId: "a",
    completed: true,
    date: new Date(2026, 5, day, 18).toISOString(),
  }) as unknown as ProgressData;

// Lunes 1 y lunes 8 de junio: dos semanas seguidas con actividad.
const progress = [oneExercise(1), oneExercise(8)];

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 5, 9, 12));
});
afterEach(() => vi.useRealTimers());

describe("medallas de semanas seguidas", () => {
  it("cuentan las semanas con actividad, como el resumen de la rutina", () => {
    const summary = computeActivityStreaks([], new Date(), trainingDateKeysFromProgress(progress, "r1"));
    expect(summary.weekStreak).toBe(2);

    const stats = buildAchievementStats(progress, [routine]);
    expect(stats.maxWeekStreak).toBe(2);
    const medal = buildProgressAchievements(stats).find((a) => a.id === "week_streak_2");
    expect(medal?.unlocked).toBe(true);
  });

  it("también en las estadísticas que ve el coach", () => {
    expect(buildCoachAchievementStats(progress, [routine]).maxWeekStreak).toBe(2);
  });

  it("una semana sin actividad corta la racha", () => {
    const stats = buildAchievementStats([oneExercise(1), oneExercise(15)], [routine]);
    expect(stats.maxWeekStreak).toBe(1);
  });
});
