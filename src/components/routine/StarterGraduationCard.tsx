import { useId, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import HappyCoach from "../mascot/HappyCoach";
import Button from "../Button";
import type { RoutineData } from "../../models/Routine";
import type { AppDispatch } from "../../store";
import { graduateStarterPlan, selectRoutine, type ThunkError } from "../../store/routineSlice";
import { isGraduationHidden, isReadyToGraduate, markGraduated, snoozeGraduation } from "../../utils/starterGraduation";

type Props = {
  routine: RoutineData;
  /** Entrenos completados con esta rutina (los mismos que cuentan para la meta semanal). */
  sessionsDone: number;
};

/** Lo que recibe Crear con IA al elegir «Personalizar con IA» (ver useRoutineAiForm). */
export function graduationAiPrefill(sessionsDone: number) {
  return {
    level: "intermedio" as const,
    notes: `Terminé el plan de inicio de My Voice (${sessionsDone} entrenos) y quiero seguir progresando.`,
  };
}

/**
 * «¡Te gradúas!»: tras unas 4 semanas con el plan de inicio, propone el siguiente plan. El plan de inicio no se
 * borra; el intermedio se guarda como rutina nueva y el usuario decide cuándo empezarlo.
 */
export default function StarterGraduationCard({ routine, sessionsDone }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const headingId = useId();
  const routineId = routine._id.toString();
  const [hidden, setHidden] = useState(() => isGraduationHidden(routineId, sessionsDone));
  const [saving, setSaving] = useState<"standard" | "ai" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<RoutineData | null>(null);

  if (created) {
    return (
      <section aria-labelledby={headingId} className="mb-3 rounded-xl border border-[#34C759]/40 bg-[#1a2e1f] p-3">
        <h2 id={headingId} className="sr-only">
          ¡Te gradúas!
        </h2>
        <p role="status" className="text-sm text-[#9ED7A7]">
          ¡Listo! Guardamos «{created.name}» en tus rutinas. Tu plan de inicio sigue ahí por si quieres volver.
        </p>
        <Button
          type="button"
          onClick={() => void dispatch(selectRoutine(created._id.toString()))}
          className="mt-2 text-sm px-3 py-2 min-h-10"
        >
          Empezar el plan intermedio
        </Button>
      </section>
    );
  }

  if (!isReadyToGraduate(routine, sessionsDone) || hidden) return null;

  const handleStandard = async () => {
    setSaving("standard");
    setError(null);
    try {
      const next = await dispatch(graduateStarterPlan({ routineId, mode: "standard" })).unwrap();
      markGraduated(routineId);
      if (next) setCreated(next);
    } catch (err) {
      setError((err as ThunkError).message || "No pudimos crear tu siguiente plan. Inténtalo de nuevo.");
    } finally {
      setSaving(null);
    }
  };

  const handleAi = async () => {
    setSaving("ai");
    setError(null);
    // Solo deja constancia para el embudo: si falla, el usuario sigue igual a Crear con IA.
    await dispatch(graduateStarterPlan({ routineId, mode: "ai" }));
    // Si al final no crea la rutina con IA, la propuesta vuelve a los pocos entrenos.
    snoozeGraduation(routineId, sessionsDone);
    navigate("/routine-AI", { state: { prefill: graduationAiPrefill(sessionsDone) } });
  };

  const handleDismiss = () => {
    snoozeGraduation(routineId, sessionsDone);
    setHidden(true);
  };

  return (
    <section aria-labelledby={headingId} className="mb-3 rounded-xl border border-[#FFD700]/40 bg-[#2a2614] p-3">
      <div className="flex items-start gap-3">
        <div className="-my-2 shrink-0 scale-75 origin-left w-[54px]">
          <HappyCoach variant="celebrate" size="sm" animated={false} illustrationOnly />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="text-sm font-bold text-[#FFD700]">
            ¡Te gradúas!
          </h2>
          <p className="text-xs text-[#E0E0E0] mt-0.5">
            Llevas {sessionsDone} entrenos con tu plan de inicio: ya tienes la base. Elige tu siguiente plan.
          </p>
          <ul className="mt-2 list-disc pl-4 text-xs text-[#CCCCCC] space-y-0.5">
            <li>
              <span className="font-semibold text-white">Plan intermedio:</span> ejercicios más exigentes y más series,
              listo al instante.
            </li>
            <li>
              <span className="font-semibold text-white">Con IA:</span> un plan a tu medida respondiendo unas preguntas.
            </li>
          </ul>
          {error && (
            <p role="alert" className="text-xs text-[#EF5350] mt-2">
              {error}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={handleStandard}
              disabled={saving !== null}
              className="text-sm px-3 py-2 min-h-10"
            >
              {saving === "standard" ? "Creando…" : "Plan intermedio al instante"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={handleAi}
              disabled={saving !== null}
              className="text-sm px-3 py-2 min-h-10"
            >
              Personalizar con IA
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={handleDismiss}
              disabled={saving !== null}
              className="text-sm px-3 py-2 min-h-10"
            >
              Ahora no
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
