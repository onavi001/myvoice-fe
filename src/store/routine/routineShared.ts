import type { RoutineData } from "../../models/Routine";
import { toThunkError } from "../../utils/apiErrors";
import type { ThunkError } from "../thunkError";

export type RoutineDay = RoutineData["days"][number];
export type RoutineExercise = RoutineDay["exercises"][number];

/** Las generaciones con IA pueden tardar bastante más que una petición normal. */
export const AI_REQUEST_TIMEOUT_MS = 90_000;

/** Los ids pueden llegar como string u ObjectId serializado; se comparan siempre como string. */
export const toId = (value: unknown) => String(value ?? "");

export const toRoutineThunkError = (error: unknown, fallbackMessage: string, aiLongRunning = false): ThunkError =>
  toThunkError(error, fallbackMessage, { aiLongRunning });
