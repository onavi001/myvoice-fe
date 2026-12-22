// Enlace de rutina compartida: cualquiera la ve y puede guardarla (con su cuenta) para entrenarla.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...a: unknown[]) => apiClient(...a),
  setUnauthorizedHandler: () => {},
}));

const { default: SharedRoutine } = await import("./SharedRoutine");
const { readPendingTrialRoutine } = await import("../utils/trialRoutine");

const SHARED = {
  name: "Fuerza de Leo",
  days: [
    {
      dayName: "Pierna",
      musclesWorked: ["Pierna"],
      warmupOptions: [],
      explanation: "",
      exercises: [
        { name: "Sentadilla", muscleGroup: ["Pierna"], sets: 4, reps: 8, repsUnit: "count", rest: "90", tips: [] },
      ],
    },
  ],
};

function Where() {
  return <p>{`Página ${useLocation().pathname}`}</p>;
}

function renderShared(code = "abcDEF123_-x") {
  render(
    <MemoryRouter initialEntries={[`/r/${code}`]}>
      <Routes>
        <Route path="/r/:code" element={<SharedRoutine />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("rutina compartida", () => {
  beforeEach(() => {
    apiClient.mockReset();
    sessionStorage.clear();
  });
  afterEach(cleanup);

  it("muestra la rutina y al guardarla pasa al registro con ella lista", async () => {
    apiClient.mockResolvedValue(structuredClone(SHARED));
    renderShared();
    expect(await screen.findByText("Sentadilla")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/Te compartieron una rutina/);
    expect(apiClient).toHaveBeenCalledWith("/api/shared-routines/abcDEF123_-x");
    await userEvent.click(screen.getByRole("button", { name: "Entrenar esta rutina gratis" }));
    expect(screen.getByText("Página /empezar")).toBeTruthy();
    const pending = readPendingTrialRoutine();
    expect(pending?.name).toBe("Fuerza de Leo");
    expect(pending?.days[0].exercises[0]).toMatchObject({ name: "Sentadilla", sets: 4, weight: 0 });
  });

  it("si el enlace ya no existe lo dice y ofrece crear una rutina", async () => {
    apiClient.mockRejectedValue({ message: "Este enlace ya no está disponible", status: 404 });
    renderShared();
    expect((await screen.findByRole("alert")).textContent).toMatch(/ya no está disponible/);
    await userEvent.click(screen.getByRole("link", { name: "Crear mi propia rutina" }));
    expect(screen.getByText("Página /empezar")).toBeTruthy();
  });

  it("si falla la conexión permite reintentar", async () => {
    apiClient
      .mockRejectedValueOnce({ message: "Sin conexión", status: 0 })
      .mockResolvedValueOnce(structuredClone(SHARED));
    renderShared();
    expect((await screen.findByRole("alert")).textContent).toMatch(/Sin conexión/);
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Sentadilla")).toBeTruthy();
  });
});
