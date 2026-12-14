import { configureStore } from "@reduxjs/toolkit";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

const { default: routineReducer } = await import("../store/routineSlice");
const { default: RoutineForm } = await import("./RoutineForm");

function renderPage() {
  const store = configureStore({ reducer: { routine: routineReducer } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/routine-form"]}>
        <Routes>
          <Route path="/routine-form" element={<RoutineForm />} />
          <Route path="/routine" element={<p>Pantalla de rutinas</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
}

describe("RoutineForm (crear rutina)", () => {
  beforeEach(() => {
    apiClient.mockReset();
  });
  afterEach(cleanup);

  it("muestra errores de validación sin llamar a la API", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByTestId("add-exercise"));
    await user.click(screen.getByRole("button", { name: "Crear rutina" }));

    expect(await screen.findByText("El nombre de la rutina es obligatorio")).toBeTruthy();
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("crea la rutina con días y ejercicios limpios y vuelve a /routine", async () => {
    apiClient.mockResolvedValue({ _id: "r1", name: "Fuerza", days: [] });
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByPlaceholderText("Ejemplo: Rutina de Fuerza"), "Fuerza");
    await user.click(screen.getByTestId("add-exercise"));
    await user.type(screen.getByPlaceholderText("Nombre del ejercicio"), "Sentadilla");
    await user.type(screen.getAllByPlaceholderText("Ej. Pecho, espalda baja")[1], "piernas, glúteos ");
    await user.click(screen.getByTestId("add-day"));
    await user.click(screen.getByRole("button", { name: "Crear rutina" }));

    await screen.findByText("Pantalla de rutinas");
    expect(apiClient).toHaveBeenCalledTimes(1);
    const [url, options] = apiClient.mock.calls[0] as [string, { method: string; body: string }];
    expect(url).toBe("/api/routines");
    expect(options.method).toBe("POST");

    const body = JSON.parse(options.body);
    expect(body.name).toBe("Fuerza");
    expect(body.days).toHaveLength(2);
    expect(body.days[0]).not.toHaveProperty("_id");
    expect(body.days[0]).not.toHaveProperty("isOpen");
    expect(body.days[0].exercises[0]).toMatchObject({ name: "Sentadilla", muscleGroup: ["piernas", "glúteos"] });
    expect(body.days[0].exercises[0]).not.toHaveProperty("_id");
    expect(body.days[1]).toMatchObject({ dayName: "Día 2", exercises: [] });
  });

  it("al crear no muestra el botón de videos (la rutina aún no existe)", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByTestId("add-exercise"));
    expect(screen.queryByRole("button", { name: "Videos" })).toBeNull();
    expect(screen.getByRole("button", { name: "Eliminar" })).toBeTruthy();
  });

  it("eliminar un ejercicio lo saca del formulario", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByTestId("add-exercise"));
    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    await waitFor(() => expect(screen.queryByPlaceholderText("Nombre del ejercicio")).toBeNull());
  });
});
