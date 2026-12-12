import { describe, expect, it } from "vitest";
import type { ProgressData } from "../models/Progress";
import { groupProgressByDay } from "./progressInsights";
import {
  INITIAL_PROGRESS_FORM,
  buildProgressChartData,
  filterProgressEntries,
  sortSessionGroups,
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

  it("filtra por búsqueda sin modificar la lista original", () => {
    const original = [...entries];
    const filtered = filterProgressEntries(entries, { search: "ej B", dateFilter: {}, muscleFilter: "", routines: [] });
    expect(filtered.map((e) => e._id)).toEqual(["b"]);
    expect(entries).toEqual(original);
  });

  describe("sortSessionGroups", () => {
    const at = (id: string, date: string, weight: number, reps: number) => ({ ...entry(id, date, weight), reps });
    const groups = groupProgressByDay([
      at("lunes-pesado", "2026-01-05T18:00:00", 100, 5),
      at("lunes-ligero", "2026-01-05T19:00:00", 40, 12),
      at("lunes-medio", "2026-01-05T17:00:00", 70, 8),
      at("martes", "2026-01-06T18:00:00", 80, 6),
    ]);
    const view = (g: ReturnType<typeof sortSessionGroups>) => g.map((d) => d.entries.map((e) => e._id));

    it("por fecha descendente: días y ejercicios del más reciente al más antiguo", () => {
      expect(view(sortSessionGroups(groups, "date", "desc"))).toEqual([
        ["martes"],
        ["lunes-ligero", "lunes-pesado", "lunes-medio"],
      ]);
    });

    it("por fecha ascendente: días y ejercicios del más antiguo al más reciente", () => {
      expect(view(sortSessionGroups(groups, "date", "asc"))).toEqual([
        ["lunes-medio", "lunes-pesado", "lunes-ligero"],
        ["martes"],
      ]);
    });

    it("por peso o reps: días recientes primero y ejercicios ordenados dentro de cada día", () => {
      expect(view(sortSessionGroups(groups, "weight", "desc"))).toEqual([
        ["martes"],
        ["lunes-pesado", "lunes-medio", "lunes-ligero"],
      ]);
      expect(view(sortSessionGroups(groups, "reps", "desc"))).toEqual([
        ["martes"],
        ["lunes-ligero", "lunes-medio", "lunes-pesado"],
      ]);
      expect(view(sortSessionGroups(groups, "weight", "asc"))).toEqual([
        ["martes"],
        ["lunes-ligero", "lunes-medio", "lunes-pesado"],
      ]);
    });

    it("no modifica los grupos recibidos", () => {
      const before = view(groups);
      sortSessionGroups(groups, "weight", "asc");
      expect(view(groups)).toEqual(before);
    });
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
