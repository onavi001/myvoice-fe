import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyServerAiUsage,
  canUseFeature,
  getUsageCount,
  isProUser,
  markFeatureExhausted,
  recordFeatureUsage,
  setProEnabled,
  usageSummary,
} from "./freemium";

describe("freemium", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15));
  });
  afterEach(() => vi.useRealTimers());

  it("permite usar la IA hasta el límite mensual", () => {
    for (let i = 0; i < 5; i += 1) {
      expect(canUseFeature("aiGenerate")).toBe(true);
      recordFeatureUsage("aiGenerate");
    }
    expect(getUsageCount("aiGenerate")).toBe(5);
    expect(canUseFeature("aiGenerate")).toBe(false);
  });

  it("cuenta cada función por separado", () => {
    recordFeatureUsage("aiImport");
    expect(getUsageCount("aiImport")).toBe(1);
    expect(getUsageCount("aiGenerate")).toBe(0);
  });

  it("reinicia el contador al cambiar de mes", () => {
    for (let i = 0; i < 5; i += 1) recordFeatureUsage("aiGenerate");
    expect(canUseFeature("aiGenerate")).toBe(false);
    vi.setSystemTime(new Date(2026, 6, 1));
    expect(canUseFeature("aiGenerate")).toBe(true);
  });

  it("Pro no tiene límites ni registra uso", () => {
    setProEnabled(true);
    for (let i = 0; i < 10; i += 1) recordFeatureUsage("aiGenerate");
    expect(getUsageCount("aiGenerate")).toBe(0);
    expect(canUseFeature("aiGenerate")).toBe(true);
    expect(usageSummary()).toBe("My Voice Pro activo");
  });

  it("el uso del servidor reemplaza al contador local", () => {
    recordFeatureUsage("aiGenerate");
    applyServerAiUsage({ unlimited: false, counts: { aiGenerate: 5, aiImport: 1 } });
    expect(getUsageCount("aiGenerate")).toBe(5);
    expect(getUsageCount("aiImport")).toBe(1);
    expect(getUsageCount("aiRegenerateExercise")).toBe(0);
    expect(canUseFeature("aiGenerate")).toBe(false);
  });

  it("si el servidor marca ilimitado (admin) no hay límites, y se quita al dejar de serlo", () => {
    applyServerAiUsage({ unlimited: true, counts: { aiGenerate: 99 } });
    expect(isProUser()).toBe(true);
    expect(canUseFeature("aiGenerate")).toBe(true);
    applyServerAiUsage({ unlimited: false, counts: {} });
    expect(isProUser()).toBe(false);
  });

  it("markFeatureExhausted bloquea la función hasta el próximo mes", () => {
    markFeatureExhausted("aiImport");
    expect(canUseFeature("aiImport")).toBe(false);
    expect(canUseFeature("aiGenerate")).toBe(true);
  });
});
