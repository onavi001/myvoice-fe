import { useId, useState } from "react";
import { useDispatch } from "react-redux";
import HappyCoach from "../mascot/HappyCoach";
import Button from "../Button";
import type { RoutineData } from "../../models/Routine";
import type { AppDispatch } from "../../store";
import { levelUpStarterPlan, type ThunkError } from "../../store/routineSlice";
import { nextStarterStage, STARTER_STAGE_COPY } from "../../utils/starterProgression";

type Props = {
  routine: RoutineData;
  /** Entrenos completados con esta rutina (los mismos que cuentan para la meta semanal). */
  sessionsDone: number;
};

/** Va por id de rutina, como las rachas: no son datos de la cuenta que haya que borrar al cerrar sesión. */
const dismissKey = (routineId: string) => `mv_starter_levelup_dismissed_${routineId}`;

function dismissedAt(routineId: string): number {
  const raw = Number(localStorage.getItem(dismissKey(routineId)));
  return Number.isFinite(raw) ? raw : 0;
}

/**
 * «¡Subes de nivel!»: el plan de inicio sube de etapa cuando el usuario ya entrenó lo suficiente. Nunca cambia la
 * rutina sin preguntar; «Ahora no» la esconde hasta el siguiente entreno.
 */
export default function StarterLevelUpCard({ routine, sessionsDone }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const headingId = useId();
  const routineId = routine._id.toString();
  const [hiddenAt, setHiddenAt] = useState(() => dismissedAt(routineId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reachedStage, setReachedStage] = useState<number | null>(null);

  if (reachedStage !== null) {
    return (
      <section aria-labelledby={headingId} className="mb-3 rounded-xl border border-[#34C759]/40 bg-[#1a2e1f] p-3">
        <h2 id={headingId} className="sr-only">
          ¡Subes de nivel!
        </h2>
        <p role="status" className="text-sm text-[#9ED7A7]">
          ¡Listo! Ya estás en la etapa {reachedStage}. Los ejercicios del plan se actualizaron.
        </p>
      </section>
    );
  }

  const stage = nextStarterStage(routine, sessionsDone);
  if (!stage || sessionsDone <= hiddenAt) return null;
  const copy = STARTER_STAGE_COPY[stage];

  const handleLevelUp = async () => {
    setSaving(true);
    setError(null);
    try {
      await dispatch(levelUpStarterPlan({ routine, stage })).unwrap();
      setReachedStage(stage);
    } catch (err) {
      setError((err as ThunkError).message || "No pudimos subir de nivel tu plan. Inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  const handleDismiss = () => {
    localStorage.setItem(dismissKey(routineId), String(sessionsDone));
    setHiddenAt(sessionsDone);
  };

  return (
    <section aria-labelledby={headingId} className="mb-3 rounded-xl border border-[#FFD700]/40 bg-[#2a2614] p-3">
      <div className="flex items-start gap-3">
        <div className="-my-2 shrink-0 scale-75 origin-left w-[54px]">
          <HappyCoach variant="celebrate" size="sm" animated={false} illustrationOnly />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="text-sm font-bold text-[#FFD700]">
            ¡Subes de nivel!
          </h2>
          <p className="text-xs text-[#E0E0E0] mt-0.5">
            Llevas {sessionsDone} entrenos con tu plan de inicio. Tu cuerpo ya se acostumbró: toca un poco más.
          </p>
          <p className="text-xs font-semibold text-white mt-2">{copy.title}</p>
          <ul className="mt-1 list-disc pl-4 text-xs text-[#CCCCCC] space-y-0.5">
            {copy.changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
          {error && (
            <p role="alert" className="text-xs text-[#EF5350] mt-2">
              {error}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" onClick={handleLevelUp} disabled={saving} className="text-sm px-3 py-2 min-h-10">
              {saving ? "Subiendo…" : "Subir de nivel"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={handleDismiss}
              disabled={saving}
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
