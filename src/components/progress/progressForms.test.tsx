// Nombres accesibles y teclado en los formularios de progreso.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProgressData } from "../../models/Progress";
import ProgressAddForm from "./ProgressAddForm";
import ProgressCard from "./ProgressCard";
import ProgressFiltersPanel from "./ProgressFiltersPanel";
import ProgressPagination from "./ProgressPagination";
import ProgressOverview from "./ProgressOverview";

const entry: ProgressData = {
  _id: "p1",
  userId: "u1",
  exerciseName: "Press banca",
  sets: 4,
  reps: 8,
  repsUnit: "count",
  weightUnit: "kg",
  weight: 60,
  notes: "Buena técnica",
  date: new Date("2026-05-04T10:00:00.000Z"),
} as ProgressData;

function renderCard(over: Partial<ComponentProps<typeof ProgressCard>> = {}) {
  const props: ComponentProps<typeof ProgressCard> = {
    entry,
    index: 0,
    expandedCardKey: "p1",
    editData: {},
    savingProgress: {},
    deletingProgress: {},
    toggleExpandCard: vi.fn(),
    handleEditChange: vi.fn(),
    handleSaveEdit: vi.fn(),
    handleDelete: vi.fn(),
    ...over,
  };
  render(<ProgressCard {...props} />);
  return props;
}

function renderAddForm(over: Partial<ComponentProps<typeof ProgressAddForm>> = {}) {
  const props: ComponentProps<typeof ProgressAddForm> = {
    showAddForm: true,
    onToggleShowAddForm: vi.fn(),
    onCloseForm: vi.fn(),
    onSubmit: vi.fn((e) => e.preventDefault()),
    newProgress: { ...entry, notes: "" },
    formErrors: {},
    exercises: ["Press banca", "Sentadilla"],
    addingProgress: false,
    onChange: vi.fn(),
    ...over,
  };
  render(<ProgressAddForm {...props} />);
  return props;
}

const field = (role: "spinbutton" | "combobox" | "textbox", name: string) => screen.getByRole(role, { name });

describe("formularios de progreso", () => {
  afterEach(cleanup);

  it("la tarjeta nombra sus campos y botones en español", () => {
    renderCard();
    expect(field("spinbutton", "Series")).toHaveProperty("value", "4");
    expect(field("spinbutton", "Reps")).toHaveProperty("value", "8");
    expect(field("combobox", "Unidad Reps")).toHaveProperty("value", "count");
    expect(field("spinbutton", "Peso")).toHaveProperty("value", "60");
    expect(field("combobox", "Unidad Peso")).toHaveProperty("value", "kg");
    expect(field("textbox", "Notas")).toHaveProperty("value", "Buena técnica");
    expect(screen.getByRole("button", { name: "Guardar cambios de Press banca" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Eliminar registro de Press banca" })).toBeTruthy();
  });

  it("la tarjeta se abre con el teclado y los campos llaman a su manejador", async () => {
    const props = renderCard({ expandedCardKey: null });
    const header = screen.getByRole("button", { name: /Press banca/, expanded: false });
    header.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(props.toggleExpandCard).toHaveBeenCalledTimes(2);
    expect(props.toggleExpandCard).toHaveBeenCalledWith("p1");
    cleanup();

    const open = renderCard();
    expect(screen.getByRole("button", { name: /Press banca/, expanded: true })).toBeTruthy();
    await userEvent.selectOptions(field("combobox", "Unidad Peso"), "lb");
    expect(open.handleEditChange).toHaveBeenCalledWith("p1", "weightUnit", "lb");
    await userEvent.click(screen.getByRole("button", { name: "Eliminar registro de Press banca" }));
    expect(open.handleDelete).toHaveBeenCalledWith("p1");
  });

  it("el formulario para agregar nombra sus campos y se abre con el teclado", async () => {
    renderAddForm();
    expect(field("combobox", "Ejercicio")).toHaveProperty("value", "Press banca");
    expect(field("spinbutton", "Series")).toBeTruthy();
    expect(field("spinbutton", "Reps")).toBeTruthy();
    expect(field("combobox", "Unidad Reps")).toBeTruthy();
    expect(field("spinbutton", "Peso")).toBeTruthy();
    expect(field("combobox", "Unidad Peso")).toBeTruthy();
    expect(field("textbox", "Notas")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Guardar progreso" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeTruthy();
    cleanup();

    const closed = renderAddForm({ showAddForm: false });
    const toggle = screen.getByRole("button", { name: "Agregar Progreso", expanded: false });
    toggle.focus();
    await userEvent.keyboard("{Enter}");
    expect(closed.onToggleShowAddForm).toHaveBeenCalledTimes(1);
  });

  it("guardar envía el formulario y cancelar no", async () => {
    const props = renderAddForm();
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(props.onCloseForm).toHaveBeenCalledTimes(1);
    expect(props.onSubmit).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Guardar progreso" }));
    expect(props.onSubmit).toHaveBeenCalledTimes(1);
  });

  it("la paginación usa nombres en español", async () => {
    const onPage = vi.fn();
    const onSize = vi.fn();
    render(
      <ProgressPagination
        totalPages={3}
        currentPage={2}
        itemsPerPage={10}
        onItemsPerPageChange={onSize}
        onCurrentPageChange={onPage}
      />
    );
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Días por página" }), "20");
    expect(onSize).toHaveBeenCalledWith(20);
    expect(screen.getByRole("spinbutton", { name: "Ir a la página" })).toHaveProperty("value", "2");
    await userEvent.click(screen.getByRole("button", { name: "Página siguiente" }));
    await userEvent.click(screen.getByRole("button", { name: "Página anterior" }));
    expect(onPage.mock.calls).toEqual([[3], [1]]);
  });

  it("el periodo elegido se anuncia, no solo con color", async () => {
    const onPeriodChange = vi.fn();
    render(
      <ProgressOverview
        routines={[]}
        selectedRoutineId={null}
        onRoutineChange={vi.fn()}
        overview={null}
        period="30d"
        onPeriodChange={onPeriodChange}
        entriesInPeriod={0}
        uniqueExercisesInPeriod={0}
        personalRecords={[]}
        lastWorkoutLabel=""
        topExerciseName={null}
        consistencyInsights={[]}
        progressAchievements={[]}
      />
    );
    const group = screen.getByRole("group", { name: "Periodo" });
    expect(group.contains(screen.getByRole("button", { name: "30 días" }))).toBe(true);
    expect(screen.getByRole("button", { name: "30 días" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "7 días" }).getAttribute("aria-pressed")).toBe("false");
    await userEvent.click(screen.getByRole("button", { name: "Todo" }));
    expect(onPeriodChange).toHaveBeenCalledWith("all");
  });

  it("los filtros usan nombres en español", async () => {
    const onToggleChart = vi.fn();
    render(
      <ProgressFiltersPanel
        showFilters
        searchQuery=""
        onSearchChange={vi.fn()}
        dateFilter={{}}
        onDateFilterChange={vi.fn()}
        muscleFilter=""
        muscles={["", "Pecho"]}
        onMuscleFilterChange={vi.fn()}
        showChart
        onToggleChart={onToggleChart}
        chartMetric="weight"
        onChartMetricChange={vi.fn()}
        chartExercise="all"
        onChartExerciseChange={vi.fn()}
        exercises={["Press banca"]}
        sortBy="date"
        onSortByChange={vi.fn()}
        sortOrder="desc"
        onSortOrderChange={vi.fn()}
      />
    );
    expect(screen.getByRole("textbox", { name: "Buscar ejercicio..." })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Músculo" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Métrica de la gráfica" })).toHaveProperty("value", "weight");
    expect(screen.getByRole("combobox", { name: "Ejercicio de la gráfica" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Ordenar por" })).toBeTruthy();
    await userEvent.click(screen.getByRole("checkbox", { name: "Ver gráfica" }));
    expect(onToggleChart).toHaveBeenCalledTimes(1);
  });
});
