import { describe, expect, it } from "vitest";
import type { ProgressData } from "../models/Progress";
import {
  INITIAL_PROGRESS_FORM,
  buildProgressChartData,
  filterAndSortProgress,
  filterEntriesInRange,
  validateProgressForm,
} from "./progressViewData";

const entry = (id: string, date: string, weight: number): ProgressData =>
  ({ ...INITIAL_PROGRESS_FORM, _id: id, userId: "u", exerciseName: `Ej ${id}`, date, weight }) as ProgressData;

const entries = [entry("a", "2026-01-03", 50), entry("b", "2026-01-01", 70), entry("c", "2026-01-02", 60)];

describe("progressViewData", () => {
  it("filtra por rango incluyendo los extremos", () => {
    const ids = filterEntriesInRange(entries, new Date("2026-01-02"), new Date("2026-01-03")).map((e) => e._id);
    expect(ids).toEqual(["a", "c"]);
    expect(filterEntriesInRange(entries)).toEqual(entries);
  });

  it("ordena sin modificar la lista original", () => {
    const original = [...entries];
    const sorted = filterAndSortProgress(entries, {
      search: "",
      dateFilter: {},
      muscleFilter: "",
      routines: [],
      sortBy: "weight",
      sortOrder: "desc",
    });
    expect(sorted.map((e) => e._id)).toEqual(["b", "c", "a"]);
    expect(entries).toEqual(original);
  });

  it("el gráfico ordena cronológicamente sin modificar la entrada", () => {
    const original = [...entries];
    const chart = buildProgressChartData(entries, "weight", "all");
    expect(chart.datasets[0].data).toEqual([70, 60, 50]);
    expect(entries).toEqual(original);
  });

  it("valida nombre y valores negativos", () => {
    expect(validateProgressForm({ ...INITIAL_PROGRESS_FORM, exerciseName: "Remo" })).toEqual({});
    expect(validateProgressForm({ ...INITIAL_PROGRESS_FORM, reps: -1, weight: -2 })).toEqual({
      exerciseName: "El nombre es obligatorio",
      reps: "Reps no pueden ser negativos",
      weight: "Peso no puede ser negativo",
    });
  });
});
