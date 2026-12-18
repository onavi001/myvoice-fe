// Campos numéricos de progreso: se pueden borrar y volver a escribir, y se validan antes de enviar.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProgressData } from "../../models/Progress";
import type { RoutineData } from "../../models/Routine";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("../../store");
const { useProgressAddForm } = await import("../../hooks/useProgressAddForm");
const { useProgressEntryEditing } = await import("../../hooks/useProgressEntryEditing");
const { default: ProgressAddForm } = await import("./ProgressAddForm");
const { default: ProgressCard } = await import("./ProgressCard");

const routines = [
  {
    _id: "r1",
    name: "Fuerza",
    days: [{ _id: "d1", dayName: "Lunes", exercises: [{ _id: "e1", name: "Press banca" }] }],
  },
] as unknown as RoutineData[];

const entry: ProgressData = {
  _id: "p1",
  userId: "u1",
  routineId: "r1",
  routineName: "Fuerza",
  dayId: "d1",
  dayName: "Lunes",
  exerciseId: "e1",
  exerciseName: "Press banca",
  sets: 4,
  reps: 8,
  repsUnit: "count",
  weightUnit: "kg",
  weight: 60,
  notes: "",
  date: new Date("2026-05-04T10:00:00.000Z"),
  completed: true,
};

const toast = vi.fn();
const navigate = vi.fn();

function AddHarness() {
  const form = useProgressAddForm(navigate, toast, routines, "r1");
  return (
    <ProgressAddForm
      showAddForm
      onToggleShowAddForm={() => {}}
      onCloseForm={() => {}}
      onSubmit={form.handleAddSubmit}
      newProgress={form.newProgress}
      formErrors={form.formErrors}
      exercises={["Press banca"]}
      addingProgress={form.addingProgress}
      onChange={form.handleAddChange}
    />
  );
}

function EditHarness() {
  const editing = useProgressEntryEditing([entry], navigate, toast);
  return (
    <ProgressCard
      entry={entry}
      index={0}
      expandedCardKey="p1"
      editData={editing.editData}
      savingProgress={editing.savingProgress}
      deletingProgress={editing.deletingProgress}
      toggleExpandCard={() => {}}
      handleEditChange={editing.handleEditChange}
      handleSaveEdit={editing.handleSaveEdit}
      handleDelete={editing.handleDelete}
    />
  );
}

function renderWithStore(ui: React.ReactNode) {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  render(<Provider store={store}>{ui}</Provider>);
}

const numberField = (name: string) => screen.getByRole("spinbutton", { name }) as HTMLInputElement;
const sentBody = () =>
  JSON.parse((apiClient.mock.calls[apiClient.mock.calls.length - 1] as [string, { body: string }])[1].body);

beforeEach(() => {
  apiClient.mockReset();
  apiClient.mockImplementation(async (_url: string, init?: { body?: string }) => ({
    ...entry,
    ...JSON.parse(init?.body ?? "{}"),
    _id: "p1",
  }));
  toast.mockReset();
});
afterEach(cleanup);

describe("registrar progreso", () => {
  it("un campo numérico borrado queda vacío y se puede volver a escribir", async () => {
    renderWithStore(<AddHarness />);
    await userEvent.clear(numberField("Peso"));
    expect(numberField("Peso").value).toBe("");
    await userEvent.type(numberField("Peso"), "22.5");
    expect(numberField("Peso").value).toBe("22.5");
  });

  it("envía números al servidor", async () => {
    renderWithStore(<AddHarness />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Ejercicio" }), "Press banca");
    for (const [name, value] of [
      ["Series", "3"],
      ["Reps", "10"],
      ["Peso", "22.5"],
    ]) {
      await userEvent.clear(numberField(name));
      await userEvent.type(numberField(name), value);
    }
    await userEvent.click(screen.getByRole("button", { name: "Guardar progreso" }));

    await vi.waitFor(() => expect(apiClient).toHaveBeenCalled());
    expect(sentBody()).toMatchObject({ sets: 3, reps: 10, weight: 22.5, exerciseId: "e1" });
  });

  it("no envía un campo vacío y lo avisa como error", async () => {
    renderWithStore(<AddHarness />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Ejercicio" }), "Press banca");
    await userEvent.clear(numberField("Series"));
    await userEvent.click(screen.getByRole("button", { name: "Guardar progreso" }));

    expect(screen.getByRole("alert").textContent).toBe("Indica las series");
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("los errores de validación se anuncian", async () => {
    renderWithStore(<AddHarness />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Ejercicio" }), "Press banca");
    await userEvent.clear(numberField("Reps"));
    await userEvent.type(numberField("Reps"), "2.5");
    expect(screen.getByRole("alert").textContent).toBe("Las reps deben ser un número entero");
  });
});

describe("editar progreso", () => {
  it("un campo borrado queda vacío, se puede reescribir y se guarda como número", async () => {
    renderWithStore(<EditHarness />);
    await userEvent.clear(numberField("Peso"));
    expect(numberField("Peso").value).toBe("");
    await userEvent.type(numberField("Peso"), "7.5");
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios de Press banca" }));

    await vi.waitFor(() => expect(apiClient).toHaveBeenCalled());
    expect(sentBody()).toMatchObject({ weight: 7.5, sets: 4, reps: 8 });
  });

  it("no guarda un campo vacío", async () => {
    renderWithStore(<EditHarness />);
    await userEvent.clear(numberField("Series"));
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios de Press banca" }));

    expect(toast).toHaveBeenCalledWith({ message: "Indica las series", variant: "error" });
    expect(apiClient).not.toHaveBeenCalled();
  });
});
