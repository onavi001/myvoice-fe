import { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { AppDispatch } from "../store";
import { createDay, createRoutine, deleteRoutine, type ThunkError } from "../store/routineSlice";
import type { RoutineTemplate } from "../data/routineTemplates";
import { IExercise } from "../models/Exercise";
import { IRoutine } from "../models/Routine";

type TemplateExercise = RoutineTemplate["draft"]["days"][number]["exercises"][number];

/** Los ids de la plantilla son locales: el servidor asigna los suyos. */
function withoutId(exercise: TemplateExercise): Omit<TemplateExercise, "_id"> {
  const copy: Partial<TemplateExercise> = { ...exercise };
  delete copy._id;
  return copy as Omit<TemplateExercise, "_id">;
}

/** Crea una rutina a partir de una plantilla (sin IA) y lleva a Mis rutinas. */
export function useApplyRoutineTemplate(onApplied?: () => void) {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applyTemplate = async (template: RoutineTemplate) => {
    setLoadingId(template.id);
    setError(null);
    let routineId: string | null = null;
    try {
      const created = await dispatch(
        createRoutine({
          name: template.draft.name,
          days: [],
          notes: template.description,
        } as unknown as IRoutine)
      ).unwrap();
      routineId = created._id.toString();

      for (const day of template.draft.days) {
        await dispatch(
          createDay({
            routineId,
            dayData: {
              dayName: day.dayName,
              explanation: day.explanation,
              warmupOptions: day.warmupOptions,
              musclesWorked: day.musclesWorked,
              // IDay tipa los ejercicios como guardados; al crear, el servidor completa el _id.
              exercises: day.exercises.map(withoutId) as IExercise[],
            },
          })
        ).unwrap();
      }

      onApplied?.();
      navigate("/routine");
    } catch (err) {
      // No dejar una rutina a medias: se borra para que el usuario pueda reintentar limpio.
      if (routineId) await dispatch(deleteRoutine(routineId));
      setError((err as ThunkError).message || "No se pudo crear la plantilla");
    } finally {
      setLoadingId(null);
    }
  };

  return { applyTemplate, loadingId, error };
}
