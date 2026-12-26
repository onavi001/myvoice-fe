import type { AppDispatch } from "../store";
import { createDay, createRoutine, deleteRoutine } from "../store/routineSlice";
import type { IRoutine, RoutineData } from "../models/Routine";
import { validateAndAdjustDay } from "./routineAiDraft";

/** El plan de inicio se guarda marcado como tal para poder subir de etapa después. */
export const starterFlag = (routine: Pick<RoutineData, "starterPlan">) =>
  routine.starterPlan ? { starterPlan: true } : {};

export type PersistResult = { routineId: string; daysSaved: number; totalDays: number };

/**
 * Guarda un borrador de rutina (generado con IA) en la cuenta: la rutina y luego cada día.
 * Si no se guardó ningún día, borra la rutina vacía y relanza el error para poder reintentar sin copias.
 * Si se guardó una parte, devuelve cuántos días quedaron.
 */
export async function persistRoutineDraft(
  dispatch: AppDispatch,
  routine: RoutineData,
  notes = ""
): Promise<PersistResult> {
  const created = await dispatch(
    createRoutine({ name: routine.name.trim(), days: [], notes, ...starterFlag(routine) } as unknown as IRoutine)
  ).unwrap();
  const routineId = created._id.toString();
  const totalDays = routine.days.length;
  let daysSaved = 0;
  try {
    for (const day of routine.days) {
      await dispatch(createDay({ routineId, dayData: validateAndAdjustDay(day) })).unwrap();
      daysSaved += 1;
    }
  } catch (error) {
    if (daysSaved === 0) {
      await dispatch(deleteRoutine(routineId))
        .unwrap()
        .catch(() => undefined);
      throw error;
    }
  }
  return { routineId, daysSaved, totalDays };
}
