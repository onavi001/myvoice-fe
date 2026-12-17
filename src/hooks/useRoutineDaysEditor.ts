import { useCallback, useState } from "react";
import { parseListFieldInput } from "../utils/listFieldInput";
import {
  circuitIdsOf,
  createEmptyDay,
  createEmptyExercise,
  groupExercisesByCircuit,
  type DayFormData,
} from "../utils/routineFormData";
import { ROUTINE_LIMITS } from "../utils/textLimits";

type Options = {
  initialDays?: DayFormData[];
  /** Bloquea los cambios de contenido (rutina asignada por un coach). Abrir/cerrar sigue funcionando. */
  locked?: boolean;
};

/**
 * Estado de días y ejercicios compartido por crear y editar rutina.
 * Cada cambio clona el estado: nunca muta objetos que ya están en el estado anterior.
 */
export function useRoutineDaysEditor({ initialDays = [], locked = false }: Options = {}) {
  const [days, setDays] = useState<DayFormData[]>(initialDays);
  const [allExpanded, setAllExpanded] = useState(false);

  /** Aplica `recipe` sobre una copia profunda del estado, salvo que esté bloqueado. */
  const editDays = useCallback(
    (recipe: (draft: DayFormData[]) => DayFormData[] | void) => {
      if (locked) return;
      setDays((prev) => {
        const draft = structuredClone(prev);
        return recipe(draft) ?? draft;
      });
    },
    [locked]
  );

  const handleAddDay = useCallback(() => {
    editDays((draft) => (draft.length >= ROUTINE_LIMITS.days ? draft : [...draft, createEmptyDay(draft.length + 1)]));
  }, [editDays]);

  const handleDeleteDay = useCallback(
    (dayIndex: number) => editDays((draft) => draft.filter((_, index) => index !== dayIndex)),
    [editDays]
  );

  const handleAddExercise = useCallback(
    (dayIndex: number) =>
      editDays((draft) => {
        if (draft[dayIndex].exercises.length >= ROUTINE_LIMITS.exercisesPerDay) return;
        draft[dayIndex].exercises.push(createEmptyExercise());
      }),
    [editDays]
  );

  const handleDeleteExercise = useCallback(
    (dayIndex: number, exerciseId: string) =>
      editDays((draft) => {
        draft[dayIndex].exercises = draft[dayIndex].exercises.filter((ex) => ex._id !== exerciseId);
      }),
    [editDays]
  );

  const handleDayChange = useCallback(
    (dayIndex: number, field: string, value: string) =>
      editDays((draft) => {
        if (field === "musclesWorked" || field === "warmupOptions") {
          draft[dayIndex][field] = parseListFieldInput(value);
        } else {
          draft[dayIndex] = { ...draft[dayIndex], [field]: value };
        }
      }),
    [editDays]
  );

  const handleExerciseChange = useCallback(
    (dayIndex: number, exerciseId: string, field: string, value: string | number) =>
      editDays((draft) => {
        const exercises = draft[dayIndex].exercises;
        const exerciseIndex = exercises.findIndex((ex) => ex._id === exerciseId);
        if (exerciseIndex === -1) return;
        if (typeof value === "string" && (field === "muscleGroup" || field === "tips")) {
          exercises[exerciseIndex][field] = parseListFieldInput(value);
        } else {
          exercises[exerciseIndex] = { ...exercises[exerciseIndex], [field]: value };
        }
      }),
    [editDays]
  );

  const toggleDay = useCallback((dayIndex: number) => {
    setDays((prev) => prev.map((day, index) => (index === dayIndex ? { ...day, isOpen: !day.isOpen } : day)));
  }, []);

  const toggleExercise = useCallback((dayIndex: number, exerciseId: string) => {
    setDays((prev) =>
      prev.map((day, index) =>
        index === dayIndex
          ? {
              ...day,
              exercises: day.exercises.map((ex) => (ex._id === exerciseId ? { ...ex, isOpen: !ex.isOpen } : ex)),
            }
          : day
      )
    );
  }, []);

  const toggleAll = useCallback(() => {
    setAllExpanded((prev) => {
      const isOpen = !prev;
      setDays((prevDays) =>
        prevDays.map((day) => ({ ...day, isOpen, exercises: day.exercises.map((ex) => ({ ...ex, isOpen })) }))
      );
      return isOpen;
    });
  }, []);

  const getCircuitIdsForDay = useCallback((dayIndex: number) => circuitIdsOf(days[dayIndex]), [days]);

  return {
    days,
    setDays,
    allExpanded,
    handleAddDay,
    handleDeleteDay,
    handleAddExercise,
    handleDeleteExercise,
    handleDayChange,
    handleExerciseChange,
    toggleDay,
    toggleExercise,
    toggleAll,
    getCircuitIdsForDay,
    groupExercisesByCircuit,
  };
}
