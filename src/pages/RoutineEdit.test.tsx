import { configureStore } from "@reduxjs/toolkit";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../models/Routine";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

const { default: routineReducer } = await import("../store/routineSlice");
const { default: userReducer } = await import("../store/userSlice");
const { default: RoutineEdit } = await import("./RoutineEdit");

const routine = (overrides: Partial<RoutineData> = {}): RoutineData =>
  ({
    _id: "r1",
    userId: "u1",
    name: "Fuerza",
    days: [
      {
        _id: "d1",
        dayName: "Lunes",
        musclesWorked: ["pecho"],
        warmupOptions: [],
        explanation: "",
        exercises: [
          {
            _id: "e1",
            name: "Press banca",
            muscleGroup: ["pecho"],
            sets: 4,
            reps: 8,
            repsUnit: "count",
            weightUnit: "kg",
            weight: 60,
            rest: "90",
            tips: [],
            completed: false,
            videos: [],
          },
        ],
      },
    ],
    createdAt: "",
    updatedAt: "",
    ...overrides,
  }) as RoutineData;

/** Sin `r`, la rutina no está en la lista y la página la pide al servidor. */
function renderPage(r?: RoutineData) {
  const store = configureStore({ reducer: { routine: routineReducer, user: userReducer } });
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: r ? [r] : [] });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/routine-edit/r1"]}>
        <Routes>
          <Route path="/routine-edit/:routineId" element={<RoutineEdit />} />
          <Route path="/routine" element={<p>Pantalla de rutinas</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
}

describe("RoutineEdit", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
  });
  afterEach(cleanup);

  it("precarga la rutina y guarda los cambios con PUT", async () => {
    apiClient.mockResolvedValue(routine({ name: "Fuerza 2" }));
    const user = userEvent.setup();
    renderPage(routine());

    const nameInput = screen.getByDisplayValue("Fuerza");
    await user.clear(nameInput);
    await user.type(nameInput, "Fuerza 2");
    await user.click(screen.getByRole("button", { name: "Guardar rutina" }));

    await screen.findByText("Pantalla de rutinas");
    const [url, options] = apiClient.mock.calls[0] as [string, { method: string; body: string }];
    expect(url).toBe("/api/routines/r1");
    expect(options.method).toBe("PUT");
    const { routineData } = JSON.parse(options.body);
    expect(routineData.name).toBe("Fuerza 2");
    expect(routineData.days[0]).toMatchObject({ _id: "d1", dayName: "Lunes" });
    expect(routineData.days[0].exercises[0]).toMatchObject({ _id: "e1", name: "Press banca" });
    expect(routineData.days[0]).not.toHaveProperty("isOpen");
  });

  it("reordena los ejercicios de un día y guarda el nuevo orden", async () => {
    apiClient.mockResolvedValue(routine());
    const user = userEvent.setup();
    const base = routine();
    const press = base.days[0].exercises[0];
    renderPage(
      routine({
        days: [{ ...base.days[0], exercises: [press, { ...press, _id: "e2", name: "Remo" }] }],
      })
    );

    await user.click(screen.getByRole("button", { name: /Lunes/ }));
    expect((screen.getByRole("button", { name: "Subir Press banca" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Bajar Remo" }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "Bajar Press banca" }));
    expect((screen.getByRole("button", { name: "Subir Press banca" }) as HTMLButtonElement).disabled).toBe(false);
    await user.click(screen.getByRole("button", { name: "Guardar rutina" }));

    await screen.findByText("Pantalla de rutinas");
    const [, options] = apiClient.mock.calls[0] as [string, { body: string }];
    const { routineData } = JSON.parse(options.body);
    expect(routineData.days[0].exercises.map((ex: { _id: string }) => ex._id)).toEqual(["e2", "e1"]);
  });

  describe("eliminar la rutina", () => {
    afterEach(() => vi.restoreAllMocks());

    it("pide confirmación con el nombre y, si se cancela, no borra nada", async () => {
      const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
      renderPage(routine());
      await userEvent.click(screen.getByRole("button", { name: "Eliminar rutina" }));

      expect(confirm).toHaveBeenCalledWith(expect.stringContaining("¿Eliminar la rutina «Fuerza»?"));
      expect(apiClient).not.toHaveBeenCalled();
      expect(screen.getByRole("heading", { name: "Editar Rutina: Fuerza" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Eliminar rutina" })).toHaveProperty("disabled", false);
    });

    it("al confirmar la borra y vuelve a la lista", async () => {
      vi.spyOn(window, "confirm").mockReturnValue(true);
      apiClient.mockResolvedValue({ id: "r1" });
      renderPage(routine());
      await userEvent.click(screen.getByRole("button", { name: "Eliminar rutina" }));

      await screen.findByText("Pantalla de rutinas");
      const [url, options] = apiClient.mock.calls[0] as [string, { method: string }];
      expect(url).toBe("/api/routines/r1");
      expect(options.method).toBe("DELETE");
    });
  });

  it("si no puede pedir la rutina por la red, lo dice y Reintentar la carga en vez de salir", async () => {
    let offline = true;
    apiClient.mockImplementation(async (url: string) => {
      if (url === "/api/routines/r1") {
        if (offline) throw { message: "Failed to fetch" };
        return routine();
      }
      throw new Error(`inesperado: ${url}`);
    });
    renderPage();

    expect((await screen.findByRole("alert")).textContent).toContain("No se pudo cargar la rutina.");
    expect(screen.queryByText("Pantalla de rutinas")).toBeNull();
    // Sin red no se reintenta solo: cada intento lo pide el usuario.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(apiClient.mock.calls.filter(([url]) => url === "/api/routines/r1")).toHaveLength(1);

    offline = false;
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByRole("heading", { name: "Editar Rutina: Fuerza" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("si la rutina ya no existe, vuelve a la lista de rutinas", async () => {
    apiClient.mockImplementation(async (url: string) => {
      if (url === "/api/routines/r1") throw { message: "Rutina no encontrada", status: 404 };
      throw new Error(`inesperado: ${url}`);
    });
    renderPage();

    expect(await screen.findByText("Pantalla de rutinas")).toBeTruthy();
  });

  it("si guardar falla, muestra el motivo del servidor", async () => {
    apiClient.mockRejectedValue({ message: "Sin conexión", status: 0 });
    const user = userEvent.setup();
    renderPage(routine());
    await user.click(screen.getByRole("button", { name: "Guardar rutina" }));

    expect((await screen.findByRole("alert")).textContent).toContain("No se pudo guardar la rutina: Sin conexión");
    expect(screen.queryByText("Pantalla de rutinas")).toBeNull();
  });

  it("bloquea la edición si la rutina la asignó un coach", () => {
    renderPage(routine({ couchId: "coach1" }));
    expect(screen.getByText("Esta rutina solo puede ser editada por el coach asignado.")).toBeTruthy();
    expect((screen.getByDisplayValue("Fuerza") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Guardar rutina" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: /Agregar día/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});
