import { useCallback, useState } from "react";
import { useDispatch } from "react-redux";
import type { NavigateFunction } from "react-router-dom";
import { AppDispatch } from "../store";
import { addProgress } from "../store/progressSlice";
import {
  INITIAL_PROGRESS_FORM,
  validateProgressForm,
  type ProgressFormData,
  type ProgressFormErrors,
} from "../utils/progressViewData";
import { reportProgressError, type SetProgressToast } from "./progressFeedback";

/** Formulario para registrar progreso a mano, con validación en vivo. */
export function useProgressAddForm(navigate: NavigateFunction, setToast: SetProgressToast) {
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
    setAddingProgress(true);
    try {
      await dispatch(addProgress(newProgress)).unwrap();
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
