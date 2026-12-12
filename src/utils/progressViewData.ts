import { ProgressData } from "../models/Progress";
import { RoutineData } from "../models/Routine";

export type ProgressFormData = Omit<ProgressData, "_id" | "userId">;
export type ProgressFormErrors = Partial<Record<keyof ProgressFormData, string>>;
export type ProgressSortBy = "date" | "weight" | "reps";
export type ProgressSortOrder = "asc" | "desc";
export type ProgressChartMetric = "weight" | "reps" | "sets";

export const INITIAL_PROGRESS_FORM: ProgressFormData = {
  exerciseName: "",
  sets: 0,
  reps: 0,
  repsUnit: "count",
  weightUnit: "kg",
  weight: 0,
  notes: "",
  date: new Date(),
  completed: false,
  dayName: "",
  routineId: "",
  dayId: "",
  routineName: "",
  exerciseId: "",
};

export function validateProgressForm(data: ProgressFormData): ProgressFormErrors {
  const errors: ProgressFormErrors = {};
  if (!data.exerciseName) errors.exerciseName = "El nombre es obligatorio";
  if (data.sets < 0) errors.sets = "Series no pueden ser negativas";
  if (data.reps < 0) errors.reps = "Reps no pueden ser negativos";
  if (data.weight < 0) errors.weight = "Peso no puede ser negativo";
  return errors;
}

/** Entradas dentro de [start, end]; sin límites devuelve todas. */
export function filterEntriesInRange(entries: ProgressData[], start?: Date, end?: Date): ProgressData[] {
  return entries.filter((entry) => {
    const d = new Date(entry.date);
    if (start && d < start) return false;
    if (end && d > end) return false;
    return true;
  });
}

/** Aplica búsqueda, fechas y músculo (según las rutinas) y ordena; no modifica `entries`. */
export function filterAndSortProgress(
  entries: ProgressData[],
  options: {
    search: string;
    dateFilter: { start?: Date; end?: Date };
    muscleFilter: string;
    routines: RoutineData[];
    sortBy: ProgressSortBy;
    sortOrder: ProgressSortOrder;
  }
): ProgressData[] {
  const { search, dateFilter, muscleFilter, routines, sortBy, sortOrder } = options;
  let result = [...entries];
  if (search) result = result.filter((entry) => entry.exerciseName.toLowerCase().includes(search.toLowerCase()));
  if (dateFilter.start) result = result.filter((entry) => new Date(entry.date) >= dateFilter.start!);
  if (dateFilter.end) result = result.filter((entry) => new Date(entry.date) <= dateFilter.end!);
  if (muscleFilter) {
    result = result.filter((entry) =>
      routines.some((routine) =>
        routine.days?.some((day) =>
          day.exercises?.some((ex) => ex.name === entry.exerciseName && day.musclesWorked?.includes(muscleFilter))
        )
      )
    );
  }
  result.sort((a, b) => {
    const aValue = sortBy === "date" ? new Date(a.date).getTime() : a[sortBy];
    const bValue = sortBy === "date" ? new Date(b.date).getTime() : b[sortBy];
    return sortOrder === "asc" ? (aValue < bValue ? -1 : 1) : bValue < aValue ? -1 : 1;
  });
  return result;
}

export function buildProgressChartData(entries: ProgressData[], metric: ProgressChartMetric, exercise: string) {
  const scoped = exercise === "all" ? entries : entries.filter((e) => e.exerciseName === exercise);
  const data = [...scoped].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  return {
    labels: data.map((entry) => new Date(entry.date).toLocaleDateString()),
    datasets: [
      {
        label: metric.charAt(0).toUpperCase() + metric.slice(1),
        data: data.map((entry) => entry[metric]),
        borderColor: "#E0E0E0",
        backgroundColor: "rgba(224, 224, 224, 0.2)",
        fill: true,
      },
    ],
  };
}

export function buildProgressChartOptions(metric: ProgressChartMetric) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: true, labels: { color: "#E0E0E0", font: { size: 12 } } },
      title: { display: true, text: `Progreso de ${metric}`, color: "#E0E0E0", font: { size: 14 } },
      tooltip: { enabled: true },
      zoom: {
        zoom: { wheel: { enabled: true }, pinch: { enabled: false }, mode: "x" as const },
        pan: { enabled: true, mode: "x" as const },
      },
    },
    scales: {
      x: { ticks: { color: "#B0B0B0", font: { size: 12 } }, grid: { color: "#4A4A4A" } },
      y: { ticks: { color: "#B0B0B0", font: { size: 12 } }, grid: { color: "#4A4A4A" } },
    },
  };
}

/** Genera el CSV del historial; papaparse se descarga solo al exportar y puede fallar sin conexión. */
export async function buildProgressCsv(entries: ProgressData[]): Promise<string> {
  const csvData = entries.map((entry) => ({
    Fecha: new Date(entry.date).toLocaleDateString(),
    Ejercicio: entry.exerciseName,
    Series: entry.sets,
    Reps: entry.reps,
    "Unidad Reps": entry.repsUnit,
    Peso: entry.weight,
    "Unidad Peso": entry.weightUnit,
    Notas: entry.notes,
  }));
  const { default: Papa } = await import("papaparse");
  return Papa.unparse(csvData);
}
