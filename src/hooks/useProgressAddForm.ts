import { useCallback, useState } from "react";
import { useDispatch } from "react-redux";
import type { NavigateFunction } from "react-router-dom";
import { AppDispatch } from "../store";
import { addProgress } from "../store/progressSlice";
import type { RoutineData } from "../models/Routine";
import {
  findExerciseContext,
  INITIAL_PROGRESS_FORM,
  toProgressNumbers,
  validateProgressForm,
  type ProgressFormData,
  type ProgressFormErrors,
} from "../utils/progressViewData";
import { reportProgressError, type SetProgressToast } from "./progressFeedback";

/** Formulario para registrar progreso a mano, con validación en vivo. */
export function useProgressAddForm(
  navigate: NavigateFunction,
  setToast: SetProgressToast,
  routines: RoutineData[],
  selectedRoutineId: string | null
) {
  const dispatch = useDispatch<AppDispatch>();
  const [showAddForm, setShowAddForm] = useState(false);
  const [newProgress, setNewProgress] = useState<ProgressFormData>(INITIAL_PROGRESS_FORM);
  const [formErrors, setFormErrors] = useState<ProgressFormErrors>({});
  const [addingProgress, setAddingProgress] = useState(false);

  const handleAddChange = useCallback((field: keyof ProgressFormData, value: string | number | Date) => {
    setNewProgress((prev) => {
      const updated = { ...prev, [field]: value };
      setFormErrors(validateProgressForm(updated));
      return updated;
    });
  }, []);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateProgressForm(newProgress);
    if (Object.keys(errors).length) {
      setFormErrors(errors);
      setToast({ message: "Por favor corrige los errores en el formulario", variant: "error" });
      return;
    }
    const context = findExerciseContext(routines, newProgress.exerciseName, selectedRoutineId);
    if (!context) {
      setFormErrors({ exerciseName: "Elige un ejercicio de tus rutinas" });
      return;
    }
    setAddingProgress(true);
    try {
      // Registrar a mano es haberlo entrenado: cuenta para rachas y estadísticas como al marcarlo en la rutina.
      await dispatch(addProgress({ ...toProgressNumbers(newProgress), ...context, completed: true })).unwrap();
      setToast({ message: "Progreso agregado correctamente", variant: "success" });
      setShowAddForm(false);
      setNewProgress({ ...INITIAL_PROGRESS_FORM, date: new Date() });
      setFormErrors({});
    } catch (err) {
      reportProgressError(err, "Error al agregar el progreso", navigate, setToast);
    } finally {
      setAddingProgress(false);
    }
  };

  return { showAddForm, setShowAddForm, newProgress, formErrors, addingProgress, handleAddChange, handleAddSubmit };
}
