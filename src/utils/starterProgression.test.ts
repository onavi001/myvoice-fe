import { describe, expect, it } from "vitest";
import type { RoutineData } from "../models/Routine";
import { nextStarterStage, sessionsNeededFor, starterLevelUpDays } from "./starterProgression";

type Exercise = RoutineData["days"][number]["exercises"][number];

const ex = (id: string, overrides: Partial<Exercise> = {}): Exercise =>
  ({
    _id: id,
    name: id,
    muscleGroup: [],
    sets: 3,
    reps: 10,
    repsUnit: "count",
    weightUnit: "kg",
    weight: 0,
    rest: "60",
    tips: [],
    completed: true,
    videos: [],
    ...overrides,
  }) as Exercise;

const routine = (overrides: Partial<RoutineData> = {}): RoutineData =>
  ({
    _id: "r1",
    userId: "u1",
    name: "Plan de inicio",
    starterPlan: true,
    starterStage: 1,
    days: [
      {
        _id: "d1",
        dayName: "Cuerpo completo A",
        musclesWorked: ["pierna"],
        warmupOptions: ["Movilidad"],
        explanation: "Guía",
        exercises: [
          ex("sentadilla"),
          ex("remo", { sets: 4, reps: 19 }),
          ex("plancha", { repsUnit: "seconds", reps: 20 }),
          ex("plancha-larga", { repsUnit: "seconds", reps: 55 }),
          ex("caminar", { repsUnit: "seconds", sets: 1, reps: 600 }),
        ],
      },
    ],
    createdAt: "",
    updatedAt: "",
    ...overrides,
  }) as RoutineData;

describe("starterProgression", () => {
  it("pide al menos 3 entrenos (o una vuelta al plan) para la etapa 2 y el doble para la 3", () => {
    expect(sessionsNeededFor(2, 3)).toBe(3);
    expect(sessionsNeededFor(3, 3)).toBe(6);
    expect(sessionsNeededFor(2, 5)).toBe(5);
    expect(sessionsNeededFor(3, 5)).toBe(10);
    expect(sessionsNeededFor(2, 1)).toBe(3);
  });

  it("propone la etapa siguiente solo en un plan de inicio con entrenos suficientes", () => {
    const r = routine({ days: [routine().days[0], routine().days[0], routine().days[0]] });
    expect(nextStarterStage(r, 2)).toBeNull();
    expect(nextStarterStage(r, 3)).toBe(2);
    expect(nextStarterStage({ ...r, starterStage: 2 }, 5)).toBeNull();
    expect(nextStarterStage({ ...r, starterStage: 2 }, 6)).toBe(3);
    expect(nextStarterStage({ ...r, starterStage: 3 }, 50)).toBeNull();
    expect(nextStarterStage({ ...r, starterPlan: undefined }, 50)).toBeNull();
    // Sin etapa guardada cuenta como la 1.
    expect(nextStarterStage({ ...r, starterStage: undefined }, 3)).toBe(2);
    expect(nextStarterStage({ ...r, days: [] }, 50)).toBeNull();
  });

  it("etapa 2: una serie más en fuerza (hasta 4) y 10 s más por tiempo (hasta 60); el cardio no cambia", () => {
    const [day] = starterLevelUpDays(routine(), 2);
    expect(day).toMatchObject({
      _id: "d1",
      dayName: "Cuerpo completo A",
      musclesWorked: ["pierna"],
      warmupOptions: ["Movilidad"],
      explanation: "Guía",
    });
    expect(day.exercises).toEqual([
      { _id: "sentadilla", sets: 4, reps: 10 },
      { _id: "remo", sets: 4, reps: 19 },
      { _id: "plancha", sets: 3, reps: 30 },
      { _id: "plancha-larga", sets: 3, reps: 60 },
      { _id: "caminar", sets: 1, reps: 600 },
    ]);
  });

  it("etapa 3: 2 repeticiones más en fuerza (hasta 20) y 5 minutos más de cardio (hasta 30)", () => {
    const [day] = starterLevelUpDays(routine(), 3);
    expect(day.exercises).toEqual([
      { _id: "sentadilla", sets: 3, reps: 12 },
      { _id: "remo", sets: 4, reps: 20 },
      { _id: "plancha", sets: 3, reps: 20 },
      { _id: "plancha-larga", sets: 3, reps: 55 },
      { _id: "caminar", sets: 1, reps: 900 },
    ]);
    const long = routine();
    long.days[0].exercises = [ex("bici", { repsUnit: "seconds", sets: 1, reps: 1700 })];
    expect(starterLevelUpDays(long, 3)[0].exercises[0]).toEqual({ _id: "bici", sets: 1, reps: 1800 });
  });
});
