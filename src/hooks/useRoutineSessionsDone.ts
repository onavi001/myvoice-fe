import { useMemo } from "react";
import { useSelector } from "react-redux";
import type { RoutineData } from "../models/Routine";
import { selectProgressEntries } from "../store/selectors";
import { calculateDayProgress } from "../utils/calculateProgress";
import { filterProgressForRoutine, syncPlanStreakWithProgress } from "../utils/progressSessions";

/**
 * Entrenos completados con la rutina: los de este dispositivo más los que llegan por el progreso del servidor
 * (otro teléfono o la web). Es el mismo historial que usan la meta semanal y las rachas.
 */
export function useRoutineSessionsDone(routine: RoutineData): number {
  const allProgress = useSelector(selectProgressEntries);
  const routineId = routine._id.toString();
  const progressKey = routine.days.map((d) => `${d._id}:${Math.round(calculateDayProgress(d))}`).join("|");
  return useMemo(
    () => syncPlanStreakWithProgress(routine, filterProgressForRoutine(allProgress, routineId)).completionLog.length,
    // progressKey fuerza el recálculo cuando se termina un día (marcar ejercicios no cambia la referencia).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [routine, routineId, allProgress, progressKey]
  );
}
