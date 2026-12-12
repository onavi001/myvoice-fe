import { describe, expect, it } from "vitest";
import { INITIAL_ROUTINE_AI_FORM, resetRoutineAiForm, sameProfileFields } from "./routineAiDraft";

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
});
