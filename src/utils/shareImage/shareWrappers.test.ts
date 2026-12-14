import { describe, expect, it, vi } from "vitest";
import type { ProgressAchievement } from "../progressAchievements";

vi.mock("./sharePngBlob", () => ({ sharePngBlob: async () => Promise.reject(new Error("boom")) }));
vi.mock("../medalShare/renderMedalShareImage", () => ({
  buildMedalShareText: () => "texto",
  renderMedalShareImage: async () => new Blob(["png"]),
}));
vi.mock("../routineShare/renderRoutineShareImage", () => ({ renderRoutineShareImage: async () => new Blob(["png"]) }));
vi.mock("../routineShare/routineShareCopy", () => ({ buildRoutineShareText: () => "texto" }));

const { shareMedalAchievement } = await import("../medalShare/shareMedalAchievement");
const { shareRoutineCompletion } = await import("../routineShare/shareRoutineCompletion");

describe("compartir medalla o sesión", () => {
  it("un fallo al compartir se devuelve como resultado, no como error sin capturar", async () => {
    const medal = { id: "m", title: "7 días", unlocked: true } as ProgressAchievement;
    await expect(shareMedalAchievement(medal)).resolves.toEqual({ ok: false, method: "error", message: "boom" });
    await expect(
      shareRoutineCompletion({ dayName: "Lunes" } as Parameters<typeof shareRoutineCompletion>[0])
    ).resolves.toEqual({ ok: false, method: "error", message: "boom" });
  });
});
