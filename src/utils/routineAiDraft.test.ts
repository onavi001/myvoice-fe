import { describe, expect, it } from "vitest";
import { INITIAL_ROUTINE_AI_FORM, resetRoutineAiForm, sameProfileFields, validateAndAdjustDay } from "./routineAiDraft";

describe("routineAiDraft", () => {
  it("al reiniciar conserva el perfil guardado y vuelve a los ajustes por defecto", () => {
    const saved = { biologicalSex: "femenino" as const, heightCm: 160, weightKg: 55, sessionDurationMin: 30 };
    expect(resetRoutineAiForm(saved)).toEqual({ ...INITIAL_ROUTINE_AI_FORM, ...saved });
    expect(resetRoutineAiForm(null)).toEqual(INITIAL_ROUTINE_AI_FORM);
  });

  it("compara solo los campos del perfil", () => {
    const a = { biologicalSex: "masculino" as const, heightCm: 170, weightKg: 70, sessionDurationMin: 60 };
    expect(sameProfileFields(a, { ...a })).toBe(true);
    expect(sameProfileFields(a, { ...a, weightKg: 71 })).toBe(false);
  });

  it("al guardar un día conserva los circuitos y no manda ids temporales", () => {
    const exercise = (id: string, circuitId?: string) => ({
      _id: id,
      name: `Ejercicio ${id}`,
      muscleGroup: [],
      sets: 3,
      reps: 10,
      repsUnit: "count" as const,
      weightUnit: "kg" as const,
      weight: 0,
      rest: "60",
      tips: [],
      completed: false,
      videos: [],
      ...(circuitId === undefined ? {} : { circuitId }),
    });
    const day = validateAndAdjustDay({
      _id: "tmp-day",
      dayName: "Full body",
      musclesWorked: [],
      warmupOptions: [],
      explanation: "",
      exercises: [exercise("tmp-1", "A"), exercise("tmp-2", "A"), exercise("tmp-3"), exercise("tmp-4", "  ")],
    });
    const exercises = day.exercises as unknown as Record<string, unknown>[];
    expect(exercises.map((ex) => ex.circuitId)).toEqual(["A", "A", undefined, undefined]);
    expect(exercises.every((ex) => !("_id" in ex))).toBe(true);
    expect("_id" in day).toBe(false);
  });
});
