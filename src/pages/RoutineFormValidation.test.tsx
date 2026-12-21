import { configureStore } from "@reduxjs/toolkit";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useParams } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../models/Routine";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

const { default: routineReducer } = await import("../store/routineSlice");
const { default: userReducer } = await import("../store/userSlice");
const { default: RoutineForm } = await import("./RoutineForm");
const { default: RoutineEdit } = await import("./RoutineEdit");

function VideosProbe() {
  const { dayIndex, exerciseIndex } = useParams();
  return <p>{`Videos del ejercicio ${dayIndex}/${exerciseIndex}`}</p>;
}

const exercise = (id: string, name: string, circuitId = "") => ({
  _id: id,
  name,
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
  circuitId,
});

const savedRoutine = {
  _id: "r1",
  userId: "u1",
  name: "Fuerza",
  days: [
    {
      _id: "d1",
      dayName: "Lunes",
      musclesWorked: [],
      warmupOptions: [],
      explanation: "",
      exercises: [exercise("e1", "Burpees", "C1"), exercise("e2", "Press banca")],
    },
  ],
  createdAt: "",
  updatedAt: "",
} as RoutineData;

function renderAt(path: string) {
  const store = configureStore({ reducer: { routine: routineReducer, user: userReducer } });
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [structuredClone(savedRoutine)] });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/routine-form" element={<RoutineForm />} />
          <Route path="/routine-edit/:routineId" element={<RoutineEdit />} />
          <Route path="/routine-edit/:routineId/videos/:dayIndex/:exerciseIndex" element={<VideosProbe />} />
          <Route path="/routine" element={<p>Pantalla de rutinas</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
}

describe("Crear rutina: validación", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
  });
  afterEach(cleanup);

  it("muestra el error en el día que lo tiene, no en el primero", async () => {
    const user = userEvent.setup();
    renderAt("/routine-form");
    await user.type(screen.getByLabelText("Nombre de la Rutina"), "Fuerza");
    await user.click(screen.getByTestId("add-day"));
    await user.clear(screen.getByLabelText("Nombre del Día 2"));
    await user.click(screen.getByRole("button", { name: "Crear rutina" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("El nombre del Día 2 es obligatorio");
    expect(alert.previousElementSibling?.textContent).toMatch(/^Día 2/);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("avisa de un ejercicio sin nombre con su propio mensaje", async () => {
    const user = userEvent.setup();
    renderAt("/routine-form");
    await user.type(screen.getByLabelText("Nombre de la Rutina"), "Fuerza");
    await user.click(screen.getByTestId("add-exercise"));
    await user.click(screen.getByRole("button", { name: "Crear rutina" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Todos los ejercicios del Día 1 deben tener un nombre");
    expect(alert.textContent).not.toContain("El nombre del día es obligatorio");
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("no acepta nombres con solo espacios", async () => {
    const user = userEvent.setup();
    renderAt("/routine-form");
    await user.type(screen.getByLabelText("Nombre de la Rutina"), "   ");
    await user.click(screen.getByRole("button", { name: "Crear rutina" }));

    expect(await screen.findByText("El nombre de la rutina es obligatorio")).toBeTruthy();
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("no guarda series vacías ni decimales", async () => {
    const user = userEvent.setup();
    renderAt("/routine-form");
    await user.type(screen.getByLabelText("Nombre de la Rutina"), "Fuerza");
    await user.click(screen.getByTestId("add-exercise"));
    await user.type(screen.getByLabelText("Nombre del Ejercicio"), "Sentadilla");
    await user.clear(screen.getByLabelText("Series"));
    await user.click(screen.getByRole("button", { name: "Crear rutina" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      'En el Día 1, "Sentadilla" necesita series y repeticiones enteras mayores que 0'
    );

    fireEvent.change(screen.getByLabelText("Series"), { target: { value: "2.5" } });
    await user.click(screen.getByRole("button", { name: "Crear rutina" }));
    expect(screen.getByRole("alert").textContent).toContain("series y repeticiones enteras");

    fireEvent.change(screen.getByLabelText("Series"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText("Descanso (s)"), { target: { value: "1.5" } });
    await user.click(screen.getByRole("button", { name: "Crear rutina" }));
    expect(screen.getByRole("alert").textContent).toContain(
      'En el Día 1, el descanso de "Sentadilla" debe ser un número entero de segundos'
    );
    expect(apiClient).not.toHaveBeenCalled();

    apiClient.mockResolvedValue({ _id: "r2", name: "Fuerza", days: [] });
    fireEvent.change(screen.getByLabelText("Descanso (s)"), { target: { value: "90" } });
    await user.click(screen.getByRole("button", { name: "Crear rutina" }));
    await screen.findByText("Pantalla de rutinas");
    const body = JSON.parse((apiClient.mock.calls[0][1] as { body: string }).body);
    // Las repeticiones las puso la sugerencia de "Sentadilla" (4 × 8); series y descanso, el usuario.
    expect(body.days[0].exercises[0]).toMatchObject({ name: "Sentadilla", sets: 4, reps: 8, rest: "90" });
  });
});

describe("Editar rutina: días y ejercicios", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
  });
  afterEach(cleanup);

  it("los días y ejercicios se abren con botones accesibles", async () => {
    const user = userEvent.setup();
    renderAt("/routine-edit/r1");
    const dayToggle = await screen.findByRole("button", { name: /Lunes/ });
    expect(dayToggle.getAttribute("aria-expanded")).toBe("false");

    await user.click(dayToggle);
    expect(dayToggle.getAttribute("aria-expanded")).toBe("true");
    const exerciseToggle = screen.getByRole("button", { name: "Press banca" });
    expect(exerciseToggle.getAttribute("aria-expanded")).toBe("false");

    exerciseToggle.focus();
    await user.keyboard("{Enter}");
    expect(exerciseToggle.getAttribute("aria-expanded")).toBe("true");
    expect((screen.getByLabelText("Nombre del Ejercicio") as HTMLInputElement).value).toBe("Press banca");
  });

  it("el error de un día cerrado sigue visible", async () => {
    const user = userEvent.setup();
    renderAt("/routine-edit/r1");
    const dayToggle = await screen.findByRole("button", { name: /Lunes/ });
    await user.click(dayToggle);
    await user.clear(screen.getByLabelText("Nombre del Día 1"));
    await user.click(screen.getByRole("button", { name: /Día 1/ }));
    expect(screen.queryByLabelText("Nombre del Día 1")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Guardar rutina" }));
    expect((await screen.findByRole("alert")).textContent).toContain("El nombre del Día 1 es obligatorio");
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("Videos abre el ejercicio correcto aunque haya circuitos", async () => {
    const user = userEvent.setup();
    renderAt("/routine-edit/r1");
    await user.click(await screen.findByRole("button", { name: /Lunes/ }));
    await user.click(screen.getByRole("button", { name: "Press banca" }));

    const card = screen.getByRole("button", { name: "Press banca" }).closest("[data-exercise-id]") as HTMLElement;
    await user.click(within(card).getByRole("button", { name: "Videos" }));

    expect(await screen.findByText("Videos del ejercicio 0/1")).toBeTruthy();
  });
});
