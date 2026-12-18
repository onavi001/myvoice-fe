import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../models/Routine";
import {
  applyPlanSession,
  computeActivityStreaks,
  computeCalendarDayStreak,
  getNextPlannedDayLabel,
  isoWeekKey,
  loadPlanStreakState,
  updatePlanStreakOnSessionComplete,
  type PlanStreakCursor,
  type SessionCompletionEvent,
} from "./planStreak";

const routine = (dayCount: number, completed = true): RoutineData =>
  ({
    _id: "r1",
    days: Array.from({ length: dayCount }, (_, i) => ({
      _id: `d${i}`,
      dayName: `Día ${i + 1}`,
      exercises: [{ _id: `e${i}`, completed }],
    })),
  }) as unknown as RoutineData;

/** Completa el día `dayIndex` en la fecha indicada (lunes 1 jun 2026 + offset). */
const completeOn = (r: RoutineData, dayIndex: number, dayOffset: number) => {
  vi.setSystemTime(new Date(2026, 5, 1 + dayOffset, 18));
  return updatePlanStreakOnSessionComplete(r, `d${dayIndex}`);
};

describe("updatePlanStreakOnSessionComplete", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it("suma uno por cada día completado en orden", () => {
    const r = routine(3);
    expect(completeOn(r, 0, 0)).toEqual({ streak: 1, advanced: true, usedGrace: false });
    expect(completeOn(r, 1, 1).streak).toBe(2);
    expect(completeOn(r, 2, 2).streak).toBe(3);
  });

  it("sigue sumando al dar más de una vuelta a la rutina", () => {
    const r = routine(2);
    completeOn(r, 0, 0);
    completeOn(r, 1, 1);
    expect(completeOn(r, 0, 2)).toEqual({ streak: 3, advanced: true, usedGrace: false });
    expect(completeOn(r, 1, 3).streak).toBe(4);
  });

  it("no cuenta dos veces el mismo día completado el mismo día", () => {
    const r = routine(2);
    completeOn(r, 0, 0);
    expect(completeOn(r, 0, 0)).toEqual({ streak: 1, advanced: false, usedGrace: false });
  });

  it("no cuenta repetir el último día completado", () => {
    const r = routine(3);
    completeOn(r, 0, 0);
    expect(completeOn(r, 0, 1)).toEqual({ streak: 1, advanced: false, usedGrace: false });
  });

  it("perdona un día saltado por semana", () => {
    const r = routine(3);
    completeOn(r, 0, 0);
    expect(completeOn(r, 2, 1)).toEqual({ streak: 2, advanced: true, usedGrace: true });
  });

  it("reinicia la racha si se salta otro día en la misma semana", () => {
    const r = routine(4);
    completeOn(r, 0, 0);
    completeOn(r, 2, 1); // usa la gracia
    expect(completeOn(r, 1, 2)).toEqual({ streak: 1, advanced: true, usedGrace: false });
  });

  it("no avanza si el día no llega al 80 % completado", () => {
    const r = routine(2, false);
    expect(completeOn(r, 0, 0)).toEqual({ streak: 0, advanced: false, usedGrace: false });
    expect(loadPlanStreakState("r1").completionLog).toHaveLength(0);
  });
});

describe("rachas de calendario", () => {
  const ev = (y: number, m: number, d: number): SessionCompletionEvent => ({
    dayId: "d0",
    dayIndex: 0,
    at: new Date(y, m, d, 18).toISOString(),
  });

  it("cuenta días seguidos hasta hoy", () => {
    const log = [ev(2026, 5, 1), ev(2026, 5, 2), ev(2026, 5, 3)];
    expect(computeCalendarDayStreak(log, new Date(2026, 5, 3, 20))).toBe(3);
  });

  it("si hoy no entrenaste, cuenta desde ayer", () => {
    const log = [ev(2026, 5, 1), ev(2026, 5, 2)];
    expect(computeCalendarDayStreak(log, new Date(2026, 5, 3, 9))).toBe(2);
  });

  it("se corta con un día sin entrenar", () => {
    const log = [ev(2026, 5, 1), ev(2026, 5, 3)];
    expect(computeCalendarDayStreak(log, new Date(2026, 5, 3, 20))).toBe(1);
    expect(computeCalendarDayStreak(log, new Date(2026, 5, 5, 20))).toBe(0);
  });

  it("calcula semanas seguidas y totales", () => {
    const log = [ev(2026, 5, 1), ev(2026, 5, 9), ev(2026, 5, 16), ev(2026, 5, 17)];
    expect(computeActivityStreaks(log, new Date(2026, 5, 17, 20))).toEqual({
      dayStreak: 2,
      weekStreak: 3,
      totalTrainingDays: 4,
      totalTrainingWeeks: 3,
    });
  });

  it("isoWeekKey usa semanas ISO (lunes a domingo)", () => {
    expect(isoWeekKey(new Date(2026, 0, 1))).toBe("2026-W01");
    expect(isoWeekKey(new Date(2026, 5, 7))).toBe("2026-W23");
    expect(isoWeekKey(new Date(2026, 5, 8))).toBe("2026-W24");
  });
});

describe("applyPlanSession", () => {
  const fresh = (): PlanStreakCursor => ({ streak: 0, nextDayIndex: 0, graceWeekKey: null });

  it("permite rachas más largas que la rutina (varias vueltas)", () => {
    const cursor = fresh();
    for (let i = 0; i < 9; i += 1) applyPlanSession(cursor, 3, i % 3, "2026-W23");
    expect(cursor).toEqual({ streak: 9, nextDayIndex: 0, graceWeekKey: null });
  });

  it("en rutinas de un día cada sesión suma", () => {
    const cursor = fresh();
    applyPlanSession(cursor, 1, 0, "2026-W23");
    applyPlanSession(cursor, 1, 0, "2026-W23");
    expect(cursor.streak).toBe(2);
  });

  it("la gracia se renueva cada semana", () => {
    const cursor = fresh();
    applyPlanSession(cursor, 4, 0, "2026-W23");
    expect(applyPlanSession(cursor, 4, 2, "2026-W23").usedGrace).toBe(true);
    expect(applyPlanSession(cursor, 4, 1, "2026-W24")).toEqual({ advanced: true, usedGrace: true });
    expect(cursor.streak).toBe(3);
  });

  it("si se quitó el día que tocaba, el primer día de la rutina sigue la racha sin gastar la gracia", () => {
    // Rutina de 4 días con la racha esperando el día 4; luego se borra ese día y quedan 3.
    const cursor: PlanStreakCursor = { streak: 3, nextDayIndex: 3, graceWeekKey: null };
    expect(applyPlanSession(cursor, 3, 0, "2026-W23")).toEqual({ advanced: true, usedGrace: false });
    expect(cursor).toEqual({ streak: 4, nextDayIndex: 1, graceWeekKey: null });
  });

  it("si se quitó el día que tocaba, repetir el último día contado no suma", () => {
    const cursor: PlanStreakCursor = { streak: 3, nextDayIndex: 3, graceWeekKey: null };
    expect(applyPlanSession(cursor, 3, 2, "2026-W23")).toEqual({ advanced: false, usedGrace: false });
    expect(cursor.streak).toBe(3);
  });

  it("no hace nada con rutinas vacías", () => {
    const cursor = fresh();
    expect(applyPlanSession(cursor, 0, 0, "2026-W23")).toEqual({ advanced: false, usedGrace: false });
    expect(cursor.streak).toBe(0);
  });
});

describe("getNextPlannedDayLabel", () => {
  beforeEach(() => localStorage.clear());

  it("si se quitó el día que tocaba, muestra el siguiente del ciclo", () => {
    const named = (names: string[]) =>
      ({
        _id: "r1",
        days: names.map((dayName, i) => ({ _id: `d${i}`, dayName, exercises: [] })),
      }) as unknown as RoutineData;
    localStorage.setItem(
      "mv_plan_streak_r1",
      JSON.stringify({ streak: 3, nextDayIndex: 3, graceWeekKey: null, completionLog: [] })
    );

    expect(getNextPlannedDayLabel(named(["Pierna", "Empuje", "Tirón", "Core"]))).toBe("Core");
    expect(getNextPlannedDayLabel(named(["Pierna", "Empuje", "Tirón"]))).toBe("Pierna");
  });
});
