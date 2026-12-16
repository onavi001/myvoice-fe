import { ProgressData } from "../models/Progress";
import { RoutineData } from "../models/Routine";
import type { DaySessionGroup } from "./progressInsights";
import { convertWeight, weightInKg, type WeightUnit } from "./weightUnits";

export type ProgressNumberField = "sets" | "reps" | "weight";
/** Mientras se edita, un campo numérico guarda el texto escrito ("" al borrarlo) para poder reescribirlo. */
export type ProgressNumberDrafts = Record<ProgressNumberField, number | string>;
export type ProgressFormData = Omit<ProgressData, "_id" | "userId" | ProgressNumberField> & ProgressNumberDrafts;
/** Cambios sin guardar de un registro del historial. */
export type ProgressEditData = Partial<Omit<ProgressData, ProgressNumberField> & ProgressNumberDrafts>;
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

const toNumber = (value: number | string) => (typeof value === "number" ? value : Number(value.trim()));
const isBlank = (value: number | string) => typeof value === "string" && value.trim() === "";

/** Mismas reglas que el servidor: series y reps enteras, nada negativo ni vacío. Y nada con fecha futura. */
export function validateProgressValues(data: ProgressNumberDrafts & { date?: Date | string }): ProgressFormErrors {
  const errors: ProgressFormErrors = {};
  if (data.date) {
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    if (new Date(data.date) > endOfToday) errors.date = "La fecha no puede ser futura";
  }
  const sets = toNumber(data.sets);
  const reps = toNumber(data.reps);
  const weight = toNumber(data.weight);
  if (isBlank(data.sets)) errors.sets = "Indica las series";
  else if (sets < 0) errors.sets = "Series no pueden ser negativas";
  else if (!Number.isInteger(sets)) errors.sets = "Las series deben ser un número entero";
  if (isBlank(data.reps)) errors.reps = "Indica las reps";
  else if (reps < 0) errors.reps = "Reps no pueden ser negativos";
  else if (!Number.isInteger(reps)) errors.reps = "Las reps deben ser un número entero";
  if (isBlank(data.weight)) errors.weight = "Indica el peso (0 si no usas peso)";
  else if (!Number.isFinite(weight)) errors.weight = "El peso debe ser un número";
  else if (weight < 0) errors.weight = "Peso no puede ser negativo";
  return errors;
}

/** Convierte los campos numéricos ya validados a número, que es lo que exige el servidor. */
export function toProgressNumbers<T extends ProgressNumberDrafts>(
  data: T
): Omit<T, ProgressNumberField> & Record<ProgressNumberField, number> {
  return { ...data, sets: toNumber(data.sets), reps: toNumber(data.reps), weight: toNumber(data.weight) };
}

export function validateProgressForm(data: ProgressFormData): ProgressFormErrors {
  const errors: ProgressFormErrors = {};
  if (!data.exerciseName) errors.exerciseName = "El nombre es obligatorio";
  return { ...errors, ...validateProgressValues(data) };
}

type ExerciseContext = Pick<ProgressFormData, "routineId" | "routineName" | "dayId" | "dayName" | "exerciseId">;

/**
 * Rutina, día e id del ejercicio elegido por nombre: el servidor los exige para guardar el registro.
 * Si el ejercicio está en varias rutinas, gana la que el usuario tiene seleccionada.
 */
export function findExerciseContext(
  routines: RoutineData[],
  exerciseName: string,
  preferredRoutineId?: string | null
): ExerciseContext | null {
  const ordered = [...routines].sort(
    (a, b) => Number(String(b._id) === preferredRoutineId) - Number(String(a._id) === preferredRoutineId)
  );
  for (const routine of ordered) {
    for (const day of routine.days ?? []) {
      const exercise = day.exercises?.find((e) => e?.name === exerciseName);
      if (exercise) {
        return {
          routineId: String(routine._id),
          routineName: routine.name,
          dayId: String(day._id),
          dayName: day.dayName,
          exerciseId: String(exercise._id),
        };
      }
    }
  }
  return null;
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

/** Aplica búsqueda, fechas y músculo (según las rutinas); no modifica `entries`. */
export function filterProgressEntries(
  entries: ProgressData[],
  options: {
    search: string;
    dateFilter: { start?: Date; end?: Date };
    muscleFilter: string;
    routines: RoutineData[];
  }
): ProgressData[] {
  const { search, dateFilter, muscleFilter, routines } = options;
  let result = [...entries];
  if (search) result = result.filter((entry) => entry.exerciseName.toLowerCase().includes(search.toLowerCase()));
  // El selector da un día (a medianoche o con la hora de la selección anterior): el filtro cubre días completos.
  if (dateFilter.start) {
    const start = new Date(dateFilter.start);
    start.setHours(0, 0, 0, 0);
    result = result.filter((entry) => new Date(entry.date) >= start);
  }
  if (dateFilter.end) {
    const end = new Date(dateFilter.end);
    end.setHours(23, 59, 59, 999);
    result = result.filter((entry) => new Date(entry.date) <= end);
  }
  if (muscleFilter) {
    result = result.filter((entry) =>
      routines.some((routine) =>
        routine.days?.some((day) =>
          day.exercises?.some((ex) => ex.name === entry.exerciseName && day.musclesWorked?.includes(muscleFilter))
        )
      )
    );
  }
  return result;
}

const entryTime = (entry: ProgressData) => new Date(entry.date).getTime();

/**
 * Orden del historial agrupado por día.
 * - Fecha: ordena los días (y los ejercicios de cada día) por fecha en el sentido elegido.
 * - Peso / Reps: los días siguen del más reciente al más antiguo y se ordenan los ejercicios de cada día.
 */
export function sortSessionGroups(
  groups: DaySessionGroup[],
  sortBy: ProgressSortBy,
  sortOrder: ProgressSortOrder
): DaySessionGroup[] {
  const dir = sortOrder === "asc" ? 1 : -1;
  const dayDir = sortBy === "date" ? dir : -1;
  return [...groups]
    .sort((a, b) => dayDir * (a.date.getTime() - b.date.getTime()))
    .map((group) => ({
      ...group,
      entries: [...group.entries].sort((a, b) => {
        if (sortBy === "date") return dir * (entryTime(a) - entryTime(b));
        const value = (entry: ProgressData) =>
          sortBy === "weight" ? weightInKg(entry.weight, entry.weightUnit) : entry[sortBy];
        return dir * (value(a) - value(b)) || entryTime(b) - entryTime(a);
      }),
    }));
}

const METRIC_LABELS: Record<ProgressChartMetric, string> = { weight: "Peso", reps: "Repeticiones", sets: "Series" };

export function buildProgressChartData(entries: ProgressData[], metric: ProgressChartMetric, exercise: string) {
  const scoped = exercise === "all" ? entries : entries.filter((e) => e.exerciseName === exercise);
  const data = [...scoped].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  // El peso se muestra en la unidad del registro más reciente; los anteriores en otra unidad se convierten.
  const unit: WeightUnit = data[data.length - 1]?.weightUnit === "lb" ? "lb" : "kg";
  return {
    labels: data.map((entry) => new Date(entry.date).toLocaleDateString()),
    datasets: [
      {
        label: metric === "weight" ? `${METRIC_LABELS.weight} (${unit})` : METRIC_LABELS[metric],
        data: data.map((entry) =>
          metric === "weight" ? convertWeight(entry.weight, entry.weightUnit, unit) : entry[metric]
        ),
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
      title: {
        display: true,
        text: `Progreso de ${METRIC_LABELS[metric].toLowerCase()}`,
        color: "#E0E0E0",
        font: { size: 14 },
      },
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
