import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("../../store");
const { default: RoutineForm } = await import("../../pages/RoutineForm");
const { searchExercises, autofillChanges } = await import("../../utils/exerciseSuggestions");
const { createEmptyExercise } = await import("../../utils/routineFormData");

const savedRoutine = {
  _id: "r1",
  userId: "u1",
  name: "Mi rutina",
  createdAt: "",
  updatedAt: "",
  days: [
    {
      _id: "d1",
      dayName: "Pierna",
      musclesWorked: [],
      warmupOptions: [],
      explanation: "",
      exercises: [
        {
          _id: "e1",
          name: "Sentadilla",
          muscleGroup: ["Cuádriceps"],
          sets: 5,
          reps: 5,
          repsUnit: "count",
          weight: 60,
          weightUnit: "kg",
          rest: "150",
          tips: ["Bajar profundo"],
          completed: false,
          videos: [],
        },
      ],
    },
  ],
};

function renderForm(routines: unknown[] = []) {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: routines });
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

const nameField = () => screen.getByRole("combobox", { name: "Nombre del Ejercicio" }) as HTMLInputElement;
const value = (label: string) => (screen.getByLabelText(label) as HTMLInputElement).value;

async function addExercise() {
  await userEvent.click(screen.getByTestId("add-exercise"));
}

describe("autocompletar ejercicios", () => {
  beforeEach(() => apiClient.mockReset());
  afterEach(cleanup);

  it("sugiere mientras se escribe y al elegir rellena el resto", async () => {
    apiClient.mockResolvedValue({ _id: "r9", name: "Fuerza", days: [] });
    renderForm();
    await userEvent.type(screen.getByLabelText("Nombre de la Rutina"), "Fuerza");
    await addExercise();
    await userEvent.type(nameField(), "press ban");

    const list = screen.getByRole("listbox", { name: "Sugerencias de ejercicios" });
    expect(nameField().getAttribute("aria-expanded")).toBe("true");
    await userEvent.click(within(list).getByRole("option", { name: /^Press de banca: 4 × 8/ }));

    expect(nameField().value).toBe("Press de banca");
    expect(value("Series")).toBe("4");
    expect(value("Repeticiones")).toBe("8");
    expect(value("Descanso (s)")).toBe("120");
    expect(screen.getByRole("status").textContent).toContain("Completamos el resto con valores sugeridos");
    expect(screen.getByText("Músculos: Pecho, Tríceps")).toBeTruthy();
    expect(screen.queryByRole("listbox", { name: "Sugerencias de ejercicios" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Crear rutina" }));
    await screen.findByText("Pantalla de rutinas");
    const body = JSON.parse((apiClient.mock.calls[0] as [string, { body: string }])[1].body);
    expect(body.days[0].exercises[0]).toMatchObject({
      name: "Press de banca",
      sets: 4,
      reps: 8,
      rest: "120",
      repsUnit: "count",
      muscleGroup: ["Pecho", "Tríceps"],
      tips: ["Junta las escápulas y apoya bien los pies"],
    });
  });

  it("con el teclado: flechas para moverse y Enter elige sin enviar el formulario", async () => {
    renderForm();
    await addExercise();
    await userEvent.type(nameField(), "remo con m");
    await userEvent.keyboard("{ArrowDown}");
    const active = nameField().getAttribute("aria-activedescendant");
    expect(active && document.getElementById(active)?.getAttribute("aria-selected")).toBe("true");
    await userEvent.keyboard("{Enter}");
    expect(nameField().value).toBe("Remo con mancuerna");
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("si se escribe el nombre completo de un ejercicio conocido, se rellena al salir del campo", async () => {
    renderForm();
    await addExercise();
    await userEvent.type(nameField(), "plancha");
    await userEvent.tab();
    expect(nameField().value).toBe("plancha");
    expect(value("Repeticiones")).toBe("30");
    expect(value("Unidad Reps")).toBe("seconds");
    expect(value("Descanso (s)")).toBe("45");
  });

  it("entrar y salir del nombre sin cambiarlo no rellena nada (p. ej. al editar una rutina)", async () => {
    renderForm();
    await addExercise();
    await userEvent.type(nameField(), "plancha");
    await userEvent.tab();
    expect(value("Repeticiones")).toBe("30");
    // El usuario vuelve a los valores de siempre a mano.
    fireEvent.change(screen.getByLabelText("Repeticiones"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("Unidad Reps"), { target: { value: "count" } });

    await userEvent.click(nameField());
    await userEvent.tab();
    expect(value("Repeticiones")).toBe("10");
    expect(value("Unidad Reps")).toBe("count");
  });

  it("no pisa lo que el usuario cambió a mano, pero otra sugerencia sí reemplaza la anterior", async () => {
    renderForm();
    await addExercise();
    fireEvent.change(screen.getByLabelText("Series"), { target: { value: "5" } });
    await userEvent.type(nameField(), "sentadilla gob");
    await userEvent.click(screen.getByRole("option", { name: /^Sentadilla goblet:/ }));
    expect(value("Series")).toBe("5");
    expect(value("Repeticiones")).toBe("12");
    expect(value("Descanso (s)")).toBe("90");

    await userEvent.clear(nameField());
    await userEvent.type(nameField(), "plancha lat");
    await userEvent.click(screen.getByRole("option", { name: /^Plancha lateral:/ }));
    expect(value("Series")).toBe("5");
    expect(value("Repeticiones")).toBe("30");
    expect(value("Unidad Reps")).toBe("seconds");
    expect(value("Descanso (s)")).toBe("45");
  });

  it("primero sugiere los ejercicios que el usuario ya usa, con sus valores", async () => {
    renderForm([savedRoutine]);
    await addExercise();
    await userEvent.type(nameField(), "sentad");
    const options = screen.getAllByRole("option");
    expect(options[0].textContent).toContain("Sentadilla");
    expect(options[0].textContent).toContain("Ya lo usas");
    await userEvent.click(options[0]);
    expect(value("Series")).toBe("5");
    expect(value("Repeticiones")).toBe("5");
    expect(value("Descanso (s)")).toBe("150");
  });

  it("los campos secundarios quedan en «Más opciones»", async () => {
    renderForm();
    await addExercise();
    const toggle = screen.getByRole("button", { name: "Más opciones" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByLabelText("Músculos Trabajados")).toBeNull();
    expect(screen.queryByLabelText("Circuito (opcional)")).toBeNull();
    await userEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByLabelText("Músculos Trabajados")).toBeTruthy();
    expect(screen.getByLabelText("Consejos")).toBeTruthy();
    expect(screen.getByLabelText("Circuito (opcional)")).toBeTruthy();
    expect(screen.getByLabelText("Notas")).toBeTruthy();
  });
});

describe("searchExercises", () => {
  it("ignora tildes, mayúsculas y plurales, y no sugiere con menos de 2 letras", () => {
    expect(searchExercises("SENTADILLAS", []).map((s) => s.name)).toContain("Sentadilla");
    expect(searchExercises("biceps", [])[0].name).toMatch(/bíceps/);
    expect(searchExercises("s", [])).toEqual([]);
  });

  it("autofillChanges solo propone campos con el valor por defecto", () => {
    const current = { ...createEmptyExercise(), reps: 15 };
    const changes = autofillChanges(current, {
      name: "X",
      muscleGroup: ["Pecho"],
      sets: 4,
      reps: 8,
      repsUnit: "count",
      rest: "90",
      tips: [],
    });
    expect(changes).toEqual({ sets: 4, rest: "90", muscleGroup: "Pecho" });
  });
});
