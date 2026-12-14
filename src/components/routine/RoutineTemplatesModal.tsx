import { useEffect, useId, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { AppDispatch } from "../../store";
import { createDay, createRoutine, deleteRoutine, type ThunkError } from "../../store/routineSlice";
import { ROUTINE_TEMPLATES, RoutineTemplate } from "../../data/routineTemplates";
import { IExercise } from "../../models/Exercise";
import { IRoutine } from "../../models/Routine";
import Button from "../Button";

type TemplateExercise = RoutineTemplate["draft"]["days"][number]["exercises"][number];

/** Los ids de la plantilla son locales: el servidor asigna los suyos. */
function withoutId(exercise: TemplateExercise): Omit<TemplateExercise, "_id"> {
  const copy: Partial<TemplateExercise> = { ...exercise };
  delete copy._id;
  return copy as Omit<TemplateExercise, "_id">;
}

type Props = {
  onClose: () => void;
};

export default function RoutineTemplatesModal({ onClose }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const titleId = useId();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && loadingId === null) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose, loadingId]);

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

      onClose();
      navigate("/routine");
    } catch (err) {
      // No dejar una rutina a medias: se borra para que el usuario pueda reintentar limpio.
      if (routineId) await dispatch(deleteRoutine(routineId));
      setError((err as ThunkError).message || "No se pudo crear la plantilla");
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl bg-[#252525] border border-[#3C3C3C] p-4"
      >
        <div className="flex justify-between items-center mb-4">
          <h2 id={titleId} className="text-lg font-semibold text-[#34C759]">
            Plantillas de rutina
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={loadingId !== null}
            className="p-2 text-[#888]"
            aria-label="Cerrar"
          >
            <XMarkIcon className="w-5 h-5" aria-hidden />
          </button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-[#FF8A80] mb-3 p-2 rounded-lg bg-[#3d2a2a]">
            {error}
          </p>
        )}
        <ul className="space-y-3">
          {ROUTINE_TEMPLATES.map((tpl) => (
            <li key={tpl.id} className="rounded-xl border border-[#3C3C3C] bg-[#1A1A1A] p-4">
              <h3 className="font-semibold text-white">{tpl.name}</h3>
              <p className="text-sm text-[#888] mt-1">{tpl.description}</p>
              <p className="text-xs text-[#666] mt-1">
                {tpl.daysPerWeek} días · {tpl.draft.days.length} sesiones
              </p>
              <Button
                onClick={() => void applyTemplate(tpl)}
                disabled={loadingId !== null}
                aria-label={`Usar plantilla ${tpl.name}`}
                className="w-full mt-3 min-h-11 rounded-xl text-sm"
              >
                {loadingId === tpl.id ? "Creando…" : "Usar plantilla"}
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
