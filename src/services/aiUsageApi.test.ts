import { beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...a: unknown[]) => apiClient(...a),
  setUnauthorizedHandler: () => {},
}));

const { syncAiUsageFromServer } = await import("./aiUsageApi");
const { hasAiRoutineCreated, markAiRoutineCreated } = await import("../utils/achievementMilestones");
const { clearAccountLocalData } = await import("../utils/accountStorage");
const { canUseFeature, getUsageCount, isProUser, recordFeatureUsage } = await import("../utils/freemium");

const usage = (extra: Record<string, unknown> = {}) => ({
  month: "2026-12",
  unlimited: false,
  limits: { aiGenerate: 5, aiImport: 3, aiRegenerateExercise: 15 },
  counts: { aiGenerate: 0, aiImport: 0, aiRegenerateExercise: 0 },
  ...extra,
});

beforeEach(() => {
  localStorage.clear();
  apiClient.mockReset();
});

describe("medalla Rutina con IA por cuenta", () => {
  it("la cuenta que nunca creó rutinas con IA no hereda la medalla de otra cuenta del dispositivo", async () => {
    markAiRoutineCreated();
    apiClient.mockResolvedValue(usage({ hasCreatedAiRoutine: false }));
    await syncAiUsageFromServer();
    expect(hasAiRoutineCreated()).toBe(false);
  });

  it("la cuenta que creó una rutina con IA en otro mes o dispositivo tiene la medalla", async () => {
    apiClient.mockResolvedValue(usage({ hasCreatedAiRoutine: true }));
    await syncAiUsageFromServer();
    expect(hasAiRoutineCreated()).toBe(true);
  });

  it("con un backend que aún no envía el dato se mantiene lo guardado en el dispositivo", async () => {
    markAiRoutineCreated();
    apiClient.mockResolvedValue(usage());
    await syncAiUsageFromServer();
    expect(hasAiRoutineCreated()).toBe(true);
  });

  it("si falla la red no cambia nada", async () => {
    markAiRoutineCreated();
    apiClient.mockRejectedValue({ message: "Sin conexión", status: 0 });
    await syncAiUsageFromServer();
    expect(hasAiRoutineCreated()).toBe(true);
  });
});

describe("cerrar sesión", () => {
  it("borra la medalla de IA, el uso de IA y el modo ilimitado de la cuenta", async () => {
    apiClient.mockResolvedValue(usage({ unlimited: true, hasCreatedAiRoutine: true }));
    await syncAiUsageFromServer();
    expect(isProUser()).toBe(true);

    clearAccountLocalData();
    expect(isProUser()).toBe(false);
    expect(hasAiRoutineCreated()).toBe(false);

    for (let i = 0; i < 5; i += 1) recordFeatureUsage("aiGenerate");
    expect(canUseFeature("aiGenerate")).toBe(false);
    clearAccountLocalData();
    expect(getUsageCount("aiGenerate")).toBe(0);
    expect(canUseFeature("aiGenerate")).toBe(true);
  });

  it("mantiene las preferencias del dispositivo", () => {
    localStorage.setItem("mv_reminders_enabled", "true");
    clearAccountLocalData();
    expect(localStorage.getItem("mv_reminders_enabled")).toBe("true");
  });
});
