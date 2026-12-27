import { beforeEach, describe, expect, it } from "vitest";
import type { RoutineData } from "../models/Routine";
import {
  GRADUATION_SNOOZE_SESSIONS,
  graduationThreshold,
  isGraduationHidden,
  isReadyToGraduate,
  markGraduated,
  snoozeGraduation,
} from "./starterGraduation";

const routine = (days: number, overrides: Partial<RoutineData> = {}) =>
  ({
    _id: "r1",
    starterPlan: true,
    starterStage: 3,
    days: Array.from({ length: days }, () => ({})),
    ...overrides,
  }) as unknown as RoutineData;

describe("starterGraduation", () => {
  beforeEach(() => localStorage.clear());

  it("pide 4 semanas de entrenos con un mínimo de 12", () => {
    expect(graduationThreshold(2)).toBe(12);
    expect(graduationThreshold(3)).toBe(12);
    expect(graduationThreshold(4)).toBe(16);
  });

  it("solo propone graduarse a un plan de inicio con entrenos suficientes", () => {
    expect(isReadyToGraduate(routine(3), 11)).toBe(false);
    expect(isReadyToGraduate(routine(3), 12)).toBe(true);
    expect(isReadyToGraduate(routine(3, { starterPlan: undefined }), 40)).toBe(false);
    expect(isReadyToGraduate(routine(0), 40)).toBe(false);
  });

  it("«Ahora no» la esconde unos entrenos y «graduado» para siempre, por rutina", () => {
    snoozeGraduation("r1", 12);
    expect(isGraduationHidden("r1", 12)).toBe(true);
    expect(isGraduationHidden("r1", 12 + GRADUATION_SNOOZE_SESSIONS - 1)).toBe(true);
    expect(isGraduationHidden("r1", 12 + GRADUATION_SNOOZE_SESSIONS)).toBe(false);
    expect(isGraduationHidden("r2", 12)).toBe(false);

    markGraduated("r1");
    expect(isGraduationHidden("r1", 999)).toBe(true);
  });
});
