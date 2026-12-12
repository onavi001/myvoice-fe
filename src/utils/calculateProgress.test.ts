import { describe, expect, it } from "vitest";
import type { RoutineData } from "../models/Routine";
import { calculateDayProgress, calculateWeekProgress, isDayFullyComplete } from "./calculateProgress";

type Day = RoutineData["days"][number];

const day = (completed: boolean[]): Day =>
  ({
    _id: Math.random().toString(36),
    dayName: "Día",
    musclesWorked: [],
    warmupOptions: [],
    explanation: "",
    exercises: completed.map((c, i) => ({ _id: `ex${i}`, name: `Ejercicio ${i}`, completed: c })),
  }) as unknown as Day;

describe("calculateDayProgress", () => {
  it("calcula el porcentaje de ejercicios completados", () => {
    expect(calculateDayProgress(day([true, false, false, true]))).toBe(50);
  });

  it("devuelve 0 en días sin ejercicios", () => {
    expect(calculateDayProgress(day([]))).toBe(0);
  });
});

describe("calculateWeekProgress", () => {
  it("pondera por ejercicio, no por día", () => {
    const routine = { days: [day([true]), day([false, false, false])] } as unknown as RoutineData;
    expect(calculateWeekProgress(routine)).toBe(25);
  });
});

describe("isDayFullyComplete", () => {
  it("solo es true si hay ejercicios y todos están completos", () => {
    expect(isDayFullyComplete(day([true, true]))).toBe(true);
    expect(isDayFullyComplete(day([true, false]))).toBe(false);
    expect(isDayFullyComplete(day([]))).toBe(false);
  });
});
