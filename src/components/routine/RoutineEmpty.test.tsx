import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../utils/apiClient", () => ({ apiClient: vi.fn(), setUnauthorizedHandler: () => {} }));

const { setupStore } = await import("../../store");
const { default: RoutineEmpty } = await import("./RoutineEmpty");

function renderEmpty() {
  render(
    <Provider store={setupStore()}>
      <MemoryRouter initialEntries={["/routine"]}>
        <Routes>
          <Route path="/routine" element={<RoutineEmpty />} />
          <Route path="/routine-AI" element={<p>Asistente</p>} />
          <Route path="/routine-form" element={<p>Formulario manual</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
}

describe("RoutineEmpty", () => {
  afterEach(cleanup);

  it("ofrece un solo camino principal que lleva al asistente", async () => {
    renderEmpty();
    const primary = screen.getByRole("button", { name: "Crear mi rutina" });
    expect(primary.id).toBe("onboarding-empty-ai-cta");
    expect(screen.queryByRole("button", { name: "Generar Rutina con IA" })).toBeNull();
    await userEvent.click(primary);
    expect(screen.getByText("Asistente")).toBeTruthy();
  });

  it("plantillas y creación manual siguen disponibles como opciones secundarias", async () => {
    renderEmpty();
    await userEvent.click(screen.getByRole("button", { name: "Usar una plantilla" }));
    expect(screen.getByRole("dialog", { name: "Plantillas de rutina" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    await userEvent.click(screen.getByRole("button", { name: "Crear manualmente" }));
    expect(screen.getByText("Formulario manual")).toBeTruthy();
  });
});
