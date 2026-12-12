import { useCallback, useState } from "react";
import { useDispatch } from "react-redux";
import type { NavigateFunction } from "react-router-dom";
import { AppDispatch } from "../store";
import { deleteProgress, editProgress } from "../store/progressSlice";
import { ProgressData } from "../models/Progress";
import { reportProgressError, type SetProgressToast } from "./progressFeedback";
import { validateProgressValues } from "../utils/progressViewData";

/** Tarjeta expandida del historial y edición/borrado de sus entradas. */
export function useProgressEntryEditing(
  progress: ProgressData[],
  navigate: NavigateFunction,
  setToast: SetProgressToast
) {
  const dispatch = useDispatch<AppDispatch>();
  const [expandedCardKey, setExpandedCardKey] = useState<string | null>(null);
  const [editData, setEditData] = useState<Record<string, Partial<ProgressData>>>({});
  const [savingProgress, setSavingProgress] = useState<Record<string, boolean>>({});
  const [deletingProgress, setDeletingProgress] = useState<Record<string, boolean>>({});

  const toggleExpandCard = useCallback((key: string) => {
    setExpandedCardKey((prev) => (prev === key ? null : key));
  }, []);

  const handleEditChange = useCallback((cardKey: string, field: keyof ProgressData, value: string | number | Date) => {
    setEditData((prev) => ({
      ...prev,
      [cardKey]: { ...prev[cardKey], [field]: value },
    }));
  }, []);

  const handleSaveEdit = async (progressId: string) => {
    const originalEntry = progress.find((p) => p._id === progressId);
    const updatedEntry = { ...originalEntry, ...editData[progressId] } as ProgressData;
    const [firstError] = Object.values(validateProgressValues(updatedEntry));
    if (firstError) {
      setToast({ message: firstError, variant: "error" });
      return;
    }
    setSavingProgress((prev) => ({ ...prev, [progressId]: true }));
    try {
      await dispatch(editProgress({ progressId, updatedEntry })).unwrap();
      setToast({ message: "Progreso actualizado correctamente", variant: "success" });
      setEditData((prev) => {
        const newData = { ...prev };
        delete newData[progressId];
        return newData;
      });
    } catch (err) {
      reportProgressError(err, "Error al actualizar el progreso", navigate, setToast);
    } finally {
      setSavingProgress((prev) => ({ ...prev, [progressId]: false }));
    }
  };

  const handleDelete = async (progressId: string) => {
    const name = progress.find((p) => p._id === progressId)?.exerciseName ?? "este ejercicio";
    if (!window.confirm(`¿Eliminar este registro de ${name}? No se puede deshacer.`)) return;
    setDeletingProgress((prev) => ({ ...prev, [progressId]: true }));
    try {
      await dispatch(deleteProgress(progressId)).unwrap();
      setToast({ message: "Progreso eliminado correctamente", variant: "success" });
      setExpandedCardKey(null);
    } catch (err) {
      reportProgressError(err, "Error al eliminar el progreso", navigate, setToast);
    } finally {
      setDeletingProgress((prev) => ({ ...prev, [progressId]: false }));
    }
  };

  return {
    expandedCardKey,
    editData,
    savingProgress,
    deletingProgress,
    toggleExpandCard,
    handleEditChange,
    handleSaveEdit,
    handleDelete,
  };
}
