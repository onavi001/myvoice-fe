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

describe("medallas de récords personales", () => {
  const lift = (day: number, weight: number): ProgressData =>
    ({
      ...oneExercise(day),
      _id: `lift${day}`,
      exerciseName: "Sentadilla",
      sets: 4,
      reps: 8,
      repsUnit: "count",
      weight,
      weightUnit: "kg",
    }) as ProgressData;

  const medal = (stats: ReturnType<typeof buildAchievementStats>, id: string) =>
    buildProgressAchievements(stats).find((a) => a.id === id);

  it("se desbloquean al superar marcas anteriores", () => {
    const none = buildAchievementStats([lift(1, 60), lift(3, 60)], [routine]);
    expect(none.personalRecords).toBe(0);
    expect(medal(none, "first_pr")?.unlocked).toBe(false);

    const one = buildAchievementStats([lift(1, 60), lift(3, 62.5)], [routine]);
    expect(one.personalRecords).toBe(1);
    expect(medal(one, "first_pr")?.unlocked).toBe(true);
    expect(medal(one, "prs_10")?.unlocked).toBe(false);

    const ten = buildAchievementStats(
      Array.from({ length: 11 }, (_, i) => lift(i + 1, 60 + i * 2.5)),
      [routine]
    );
    expect(ten.personalRecords).toBe(10);
    expect(medal(ten, "prs_10")?.unlocked).toBe(true);
  });

  it("también cuentan para el coach", () => {
    expect(buildCoachAchievementStats([lift(1, 60), lift(3, 62.5)], [routine]).personalRecords).toBe(1);
  });
});

describe("medallas de los primeros entrenos", () => {
  const stats = (totalTrainingDays: number) =>
    buildProgressAchievements({
      totalTrainingDays,
      perfectWeeksCount: 0,
      maxWeekStreak: 0,
      maxDayStreak: 0,
      maxPlanStreak: 0,
      personalRecords: 0,
      hasAnyRoutine: true,
      hasAiRoutine: false,
    });
  const unlocked = (days: number, id: string) => stats(days).find((a) => a.id === id)?.unlocked;

  it("3 entrenos y 10 entrenos premian los primeros días, antes de las rachas largas", () => {
    expect(unlocked(2, "days_3")).toBe(false);
    expect(unlocked(3, "days_3")).toBe(true);
    expect(unlocked(9, "days_10")).toBe(false);
    expect(unlocked(10, "days_10")).toBe(true);
    const ids = stats(0).map((a) => a.id);
    expect(ids.indexOf("days_3")).toBeLessThan(ids.indexOf("first_perfect_week"));
    expect(ids.indexOf("days_10")).toBeLessThan(ids.indexOf("days_30"));
  });
});
