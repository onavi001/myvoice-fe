import { useMemo } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "../store";
import type { IExercise } from "../models/Exercise";
import { suggestProgression, type ProgressionSuggestion } from "../utils/exerciseHistory";

/** Sugerencia de progresión del ejercicio según el historial de progreso ya cargado. */
export function useProgressionSuggestion(exercise: IExercise): ProgressionSuggestion | null {
  const progress = useSelector((state: RootState) => state.progress.progress);
  const { name, sets, reps, repsUnit, weight, weightUnit, completed } = exercise;
  return useMemo(
    () => suggestProgression({ name, sets, reps, repsUnit, weight, weightUnit, completed }, progress),
    [progress, name, sets, reps, repsUnit, weight, weightUnit, completed]
  );
}
