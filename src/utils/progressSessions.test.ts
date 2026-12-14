import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProgressData } from "../models/Progress";
import type { RoutineData } from "../models/Routine";
import { countWeeklyPlanSessions, loadPlanStreakState, updatePlanStreakOnSessionComplete } from "./planStreak";
import {
  countPerfectPlanWeeksFromProgress,
  countWeeklyPlanSessionsFromLog,
  inferSessionEventsFromProgress,
  syncPlanStreakWithProgress,
} from "./progressSessions";

/** Rutina r1 con los días indicados: { d1: ["a", "b"], ... } (ids de ejercicio). */
const routineWith = (days: Record<string, string[]>, completed = false): RoutineData =>
  ({
    _id: "r1",
    name: "Fuerza",
    days: Object.entries(days).map(([id, exercises]) => ({
      _id: id,
      dayName: id,
      exercises: exercises.map((ex) => ({ _id: ex, completed })),
    })),
  }) as unknown as RoutineData;

/** Registro completado de un ejercicio en la fecha (2026, mes 5 = junio). */
const entry = (dayId: string, exerciseId: string, day: number, routineId = "r1"): ProgressData =>
  ({
    _id: `${dayId}-${exerciseId}-${day}`,
    routineId,
    dayId,
    exerciseId,
    completed: true,
    date: new Date(2026, 5, day, 18).toISOString(),
  }) as unknown as ProgressData;

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 5, 10, 20)); // miércoles 10 jun 2026
});
afterEach(() => vi.useRealTimers());

describe("semanas perfectas", () => {
  it("un día borrado de la rutina no impide completar el plan", () => {
    const routine = routineWith({ d1: ["a"], d2: ["b"] });
    const progress = [
      entry("d0", "viejo", 1), // día que ya no existe en la rutina
      entry("d1", "a", 8),
      entry("d2", "b", 9),
    ];
    expect(countPerfectPlanWeeksFromProgress(routine, progress)).toBe(1);
  });

  it("una semana sin todos los días del plan no es perfecta", () => {
    const routine = routineWith({ d1: ["a"], d2: ["b"] });
    expect(countPerfectPlanWeeksFromProgress(routine, [entry("d1", "a", 8)])).toBe(0);
  });
});

describe("sesiones de la semana", () => {
  it("no cuenta días que ya no están en la rutina (nunca más que el total)", () => {
    const routine = routineWith({ d1: ["a"], d2: ["b"] });
    const log = [
      { dayId: "d0", dayIndex: 0, at: new Date(2026, 5, 8, 18).toISOString() },
      { dayId: "dX", dayIndex: 2, at: new Date(2026, 5, 8, 19).toISOString() },
      { dayId: "d1", dayIndex: 0, at: new Date(2026, 5, 9, 18).toISOString() },
    ];
    expect(countWeeklyPlanSessions(routine, log)).toEqual({ done: 1, total: 2 });
    expect(countWeeklyPlanSessionsFromLog(log, routine)).toEqual({ done: 1, total: 2 });
  });
});

describe("sesiones inferidas del historial", () => {
  it("solo cuentan los ejercicios que siguen en el día", () => {
    const routine = routineWith({ d1: ["a", "b", "c", "d", "e"] });
    // 3 de 5 ejercicios actuales (60 %) y 2 que se cambiaron por otros: no es una sesión completa.
    const progress = ["a", "b", "c", "viejo1", "viejo2"].map((ex) => entry("d1", ex, 9));
    expect(inferSessionEventsFromProgress(progress, routine)).toEqual([]);

    progress.push(entry("d1", "d", 9));
    expect(inferSessionEventsFromProgress(progress, routine)).toHaveLength(1);
  });
});

describe("racha del plan sincronizada con el historial", () => {
  it("suma las sesiones hechas en otro dispositivo aunque la racha ya fuera mayor que 0", () => {
    const routine = routineWith({ d1: ["a"], d2: ["b"], d3: ["c"] }, true);
    // En este dispositivo: días 1 y 2 completados el lunes y el martes.
    vi.setSystemTime(new Date(2026, 5, 8, 18));
    updatePlanStreakOnSessionComplete(routine, "d1");
    vi.setSystemTime(new Date(2026, 5, 9, 18));
    updatePlanStreakOnSessionComplete(routine, "d2");
    expect(loadPlanStreakState("r1").streak).toBe(2);

    // El miércoles se completó el día 3 desde otro dispositivo: llega en el historial del servidor.
    vi.setSystemTime(new Date(2026, 5, 10, 20));
    const progress = [entry("d1", "a", 8), entry("d2", "b", 9), entry("d3", "c", 10)];
    const state = syncPlanStreakWithProgress(routine, progress);

    expect(state.streak).toBe(3);
    expect(state.nextDayIndex).toBe(0);
    expect(loadPlanStreakState("r1").streak).toBe(3);
  });

  it("sin cambios en el historial conserva la racha guardada", () => {
    const routine = routineWith({ d1: ["a"], d2: ["b"] }, true);
    vi.setSystemTime(new Date(2026, 5, 8, 18));
    updatePlanStreakOnSessionComplete(routine, "d1");
    const state = syncPlanStreakWithProgress(routine, [entry("d1", "a", 8)]);
    expect(state.streak).toBe(1);
    expect(state.nextDayIndex).toBe(1);
  });
});
