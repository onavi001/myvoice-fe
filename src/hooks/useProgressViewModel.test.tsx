import { configureStore } from "@reduxjs/toolkit";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { FormEvent, ReactNode } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProgressData } from "../models/Progress";
import type { RoutineData } from "../models/Routine";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

const { default: progressReducer } = await import("../store/progressSlice");
const { default: routineReducer } = await import("../store/routineSlice");
const { default: userReducer } = await import("../store/userSlice");
const { default: coachReducer } = await import("../store/coachSlice");
const { useProgressViewModel } = await import("./useProgressViewModel");

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY).toISOString();

const routine: RoutineData = {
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
        {
          _id: "e2",
          name: "Sentadilla",
          muscleGroup: ["piernas"],
          sets: 4,
          reps: 8,
          repsUnit: "count",
          weightUnit: "kg",
          weight: 80,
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
};

const entry = (overrides: Partial<ProgressData>): ProgressData => ({
  _id: "p",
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
  date: daysAgo(1),
  completed: true,
  ...overrides,
});

const progress = [
  entry({ _id: "p1", weight: 60, date: daysAgo(1) }),
  entry({ _id: "p2", exerciseName: "Sentadilla", exerciseId: "e2", weight: 100, date: daysAgo(3) }),
  entry({ _id: "p3", weight: 55, date: daysAgo(5) }),
  entry({ _id: "p4", routineId: "otra", weight: 999, date: daysAgo(2) }),
  entry({ _id: "p5", weight: 50, date: daysAgo(60) }),
];

let location = "";
function LocationProbe() {
  location = useLocation().pathname;
  return null;
}

function renderViewModel() {
  const store = configureStore({
    reducer: { progress: progressReducer, routine: routineReducer, user: userReducer, coach: coachReducer },
  });
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [routine] });
  store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: progress });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>
      <MemoryRouter initialEntries={["/progress"]}>
        <Routes>
          <Route path="*" element={<LocationProbe />} />
        </Routes>
        {children}
      </MemoryRouter>
    </Provider>
  );
  return { store, ...renderHook(() => useProgressViewModel(), { wrapper }) };
}

const ids = (entries: ProgressData[]) => entries.map((e) => e._id);
const submitEvent = { preventDefault: () => {} } as FormEvent;

describe("useProgressViewModel", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
    location = "";
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("filtra por rutina y periodo y ordena por fecha descendente", async () => {
    const { result } = renderViewModel();
    await waitFor(() => expect(result.current.selectedRoutineId).toBe("r1"));
    expect(ids(result.current.filteredProgress)).toEqual(["p1", "p2", "p3"]);
    expect(result.current.entriesInPeriod).toBe(3);
    expect(result.current.uniqueExercisesInPeriod).toBe(2);
    expect(result.current.exercises).toEqual(expect.arrayContaining(["Press banca", "Sentadilla"]));
  });

  it("el orden por fecha invierte los días, vuelve a la primera página y no cambia las últimas sesiones", async () => {
    const { result } = renderViewModel();
    await waitFor(() => expect(result.current.selectedRoutineId).toBe("r1"));
    const dayIds = () => result.current.sessionGroups.map((g) => ids(g.entries));
    expect(dayIds()).toEqual([["p1"], ["p2"], ["p3"]]);

    act(() => result.current.setItemsPerPage(1));
    act(() => result.current.setCurrentPage(3));
    act(() => result.current.setSortOrder("asc"));
    expect(result.current.currentPage).toBe(1);
    expect(dayIds()).toEqual([["p3"], ["p2"], ["p1"]]);
    expect(result.current.recentSessions.map((g) => ids(g.entries))).toEqual([["p1"], ["p2"], ["p3"]]);

    act(() => result.current.setCurrentPage(2));
    act(() => result.current.setSortBy("weight"));
    expect(result.current.currentPage).toBe(1);
    // Por peso, los días vuelven a ir del más reciente al más antiguo.
    expect(dayIds()).toEqual([["p1"], ["p2"], ["p3"]]);
  });

  it("aplica búsqueda con debounce y filtro de músculo", async () => {
    const { result } = renderViewModel();
    await waitFor(() => expect(result.current.selectedRoutineId).toBe("r1"));

    act(() => result.current.setSearchQuery("SENTA"));
    expect(ids(result.current.filteredProgress)).toHaveLength(3);
    await waitFor(() => expect(ids(result.current.filteredProgress)).toEqual(["p2"]));

    act(() => {
      result.current.setSearchQuery("");
      result.current.setMuscleFilter("espalda");
    });
    await waitFor(() => expect(result.current.filteredProgress).toEqual([]));
  });

  it("cambiar de periodo actualiza el filtro de fechas y vuelve a la primera página", async () => {
    const { result } = renderViewModel();
    await waitFor(() => expect(result.current.selectedRoutineId).toBe("r1"));
    act(() => result.current.setCurrentPage(2));
    act(() => result.current.handlePeriodChange("90d"));
    expect(result.current.periodPreset).toBe("90d");
    expect(result.current.currentPage).toBe(1);
    expect(ids(result.current.filteredProgress)).toEqual(["p1", "p2", "p3", "p5"]);
  });

  it("recuerda la rutina elegida en localStorage", async () => {
    const { result } = renderViewModel();
    act(() => result.current.handleRoutineChange("otra"));
    expect(localStorage.getItem("mv_progress_selected_routine")).toBe("otra");
    expect(result.current.selectedRoutineId).toBe("otra");
    expect(ids(result.current.filteredProgress)).toEqual(["p4"]);
  });

  it("agrupa sesiones por día y pagina", async () => {
    const { result } = renderViewModel();
    await waitFor(() => expect(result.current.selectedRoutineId).toBe("r1"));
    expect(result.current.sessionGroups).toHaveLength(3);
    expect(result.current.recentSessions).toHaveLength(3);
    act(() => result.current.setItemsPerPage(2));
    expect(result.current.totalPages).toBe(2);
    expect(result.current.paginatedSessionGroups).toHaveLength(2);
    act(() => result.current.setCurrentPage(2));
    expect(result.current.paginatedSessionGroups).toHaveLength(1);
  });

  it("construye los datos del gráfico en orden cronológico", async () => {
    const { result } = renderViewModel();
    await waitFor(() => expect(result.current.selectedRoutineId).toBe("r1"));
    expect(result.current.chartData.datasets[0].label).toBe("Peso (kg)");
    expect(result.current.chartData.datasets[0].data).toEqual([55, 100, 60]);
    act(() => {
      result.current.setChartExercise("Press banca");
      result.current.setChartMetric("reps");
    });
    expect(result.current.chartData.datasets[0].label).toBe("Repeticiones");
    expect(result.current.chartData.datasets[0].data).toEqual([8, 8]);
    expect(result.current.chartOptions.plugins.title.text).toBe("Progreso de repeticiones");
  });

  it("valida el formulario de alta al cambiar campos y al enviar", async () => {
    const { result } = renderViewModel();
    act(() => result.current.handleAddChange("sets", -1));
    expect(result.current.formErrors).toEqual({
      exerciseName: "El nombre es obligatorio",
      sets: "Series no pueden ser negativas",
    });
    await act(() => result.current.handleAddSubmit(submitEvent));
    expect(apiClient).not.toHaveBeenCalled();
    expect(result.current.toast).toEqual({
      message: "Por favor corrige los errores en el formulario",
      variant: "error",
    });
  });

  it("agrega progreso, cierra el formulario y lo reinicia", async () => {
    const { result, store } = renderViewModel();
    apiClient.mockResolvedValueOnce(entry({ _id: "nuevo", exerciseName: "Sentadilla", date: daysAgo(0) }));
    act(() => {
      result.current.setShowAddForm(true);
      result.current.handleAddChange("exerciseName", "Sentadilla");
    });
    await act(() => result.current.handleAddSubmit(submitEvent));
    expect(apiClient).toHaveBeenCalledWith("/api/progress", expect.objectContaining({ method: "POST" }));
    expect(JSON.parse(apiClient.mock.calls[0][1].body)).toMatchObject({
      routineId: "r1",
      dayId: "d1",
      exerciseId: "e2",
      exerciseName: "Sentadilla",
      completed: true,
    });
    expect(result.current.toast).toEqual({ message: "Progreso agregado correctamente", variant: "success" });
    expect(result.current.showAddForm).toBe(false);
    expect(result.current.newProgress.exerciseName).toBe("");
    expect(result.current.formErrors).toEqual({});
    expect(result.current.addingProgress).toBe(false);
    expect(store.getState().progress.progress).toHaveLength(6);
  });

  it("guarda una edición combinando la entrada original con los cambios", async () => {
    const { result } = renderViewModel();
    apiClient.mockResolvedValueOnce(entry({ _id: "p1", weight: 65 }));
    act(() => result.current.handleEditChange("p1", "weight", 65));
    expect(result.current.editData).toEqual({ p1: { weight: 65 } });
    await act(() => result.current.handleSaveEdit("p1"));
    const [url, init] = apiClient.mock.calls[0];
    expect(url).toBe("/api/progress/p1");
    expect(JSON.parse(init.body)).toMatchObject({ _id: "p1", exerciseName: "Press banca", weight: 65 });
    expect(result.current.editData).toEqual({});
    expect(result.current.savingProgress).toEqual({ p1: false });
    expect(result.current.toast?.variant).toBe("success");
  });

  it("muestra error si falla la edición y conserva los cambios", async () => {
    const { result } = renderViewModel();
    apiClient.mockRejectedValueOnce(new Error("boom"));
    act(() => result.current.handleEditChange("p1", "weight", 65));
    await act(() => result.current.handleSaveEdit("p1"));
    expect(result.current.toast).toEqual({ message: "Error al actualizar el progreso", variant: "error" });
    expect(result.current.editData).toEqual({ p1: { weight: 65 } });
  });

  it("elimina una entrada y colapsa la tarjeta abierta", async () => {
    const { result, store } = renderViewModel();
    apiClient.mockResolvedValueOnce(null);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    act(() => result.current.toggleExpandCard("p1"));
    expect(result.current.expandedCardKey).toBe("p1");
    await act(() => result.current.handleDelete("p1"));
    expect(result.current.expandedCardKey).toBeNull();
    expect(result.current.deletingProgress).toEqual({ p1: false });
    expect(store.getState().progress.progress.map((p) => p._id)).not.toContain("p1");
  });

  it("redirige a login si el borrado responde 401", async () => {
    const { result } = renderViewModel();
    apiClient.mockRejectedValueOnce({ message: "Unauthorized", status: 401 });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    await act(() => result.current.handleDelete("p1"));
    expect(location).toBe("/login");
    expect(result.current.toast).toBeNull();
  });
});
