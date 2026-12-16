import { describe, expect, it } from "vitest";
import type { ProgressData } from "../models/Progress";
import { groupProgressByDay } from "./progressInsights";
import {
  INITIAL_PROGRESS_FORM,
  buildProgressChartData,
  buildProgressChartOptions,
  filterProgressEntries,
  sortSessionGroups,
  filterEntriesInRange,
  validateProgressForm,
  validateProgressValues,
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

  it("el filtro de fechas incluye los días elegidos completos", () => {
    const timed = [
      entry("antes", "2026-01-01T23:30:00", 40),
      entry("inicio-mañana", "2026-01-02T09:00:00", 50),
      entry("fin-tarde", "2026-01-03T18:00:00", 60),
      entry("despues", "2026-01-04T00:00:00", 70),
    ];
    // El selector devuelve el día a medianoche, o con la hora de la selección anterior.
    const filtered = filterProgressEntries(timed, {
      search: "",
      dateFilter: { start: new Date(2026, 0, 2, 15, 0), end: new Date(2026, 0, 3) },
      muscleFilter: "",
      routines: [],
    });
    expect(filtered.map((e) => e._id)).toEqual(["inicio-mañana", "fin-tarde"]);
  });

  it("no acepta registros con fecha futura, pero sí de hoy a cualquier hora", () => {
    const numbers = { sets: 3, reps: 10, weight: 50 };
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    const tomorrow = new Date(endOfToday.getTime() + 1);
    expect(validateProgressValues({ ...numbers, date: endOfToday })).toEqual({});
    expect(validateProgressValues({ ...numbers, date: new Date(2020, 0, 1) })).toEqual({});
    expect(validateProgressValues({ ...numbers, date: tomorrow })).toEqual({ date: "La fecha no puede ser futura" });
    expect(validateProgressValues({ ...numbers, date: tomorrow.toISOString() })).toEqual({
      date: "La fecha no puede ser futura",
    });
    expect(validateProgressForm({ ...INITIAL_PROGRESS_FORM, exerciseName: "Remo", date: tomorrow })).toMatchObject({
      date: "La fecha no puede ser futura",
    });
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

  it("el gráfico de peso usa la unidad del registro más reciente y convierte los demás", () => {
    const mixed = [
      { ...entry("viejo", "2026-01-01", 10), weightUnit: "kg" },
      { ...entry("nuevo", "2026-01-02", 30), weightUnit: "lb" },
    ] as ProgressData[];
    const chart = buildProgressChartData(mixed, "weight", "all");
    expect(chart.datasets[0].data).toEqual([22, 30]);
    expect(chart.datasets[0].label).toBe("Peso (lb)");
    expect(buildProgressChartData(mixed, "reps", "all").datasets[0].label).toBe("Repeticiones");
    expect(buildProgressChartOptions("weight").plugins.title.text).toBe("Progreso de peso");
  });

  it("ordenar por peso compara el peso real aunque cambie la unidad", () => {
    const day = groupProgressByDay([
      { ...entry("kg", "2026-01-01T10:00:00", 40), weightUnit: "kg" },
      { ...entry("lb", "2026-01-01T11:00:00", 50), weightUnit: "lb" },
    ] as ProgressData[]);
    const sorted = sortSessionGroups(day, "weight", "desc");
    expect(sorted[0].entries.map((e) => e._id)).toEqual(["kg", "lb"]);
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
