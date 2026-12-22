import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Button from "../components/Button";
import Loader from "../components/Loader";
import RetryButton from "../components/RetryButton";
import RoutineAIDraftSummary from "../components/routine/RoutineAIDraftSummary";
import type { RoutineData } from "../models/Routine";
import { fetchSharedRoutine, type SharedRoutineData } from "../services/shareApi";
import type { ApiError } from "../utils/apiClient";
import { savePendingTrialRoutine } from "../utils/trialRoutine";

/**
 * La rutina compartida con la forma de un borrador: los ids son solo para la vista (al guardar se descartan)
 * y los pesos empiezan en 0 porque el enlace no trae los de quien la compartió.
 */
function toDraft(shared: SharedRoutineData): RoutineData {
  return {
    _id: "shared",
    userId: "",
    name: shared.name,
    createdAt: "",
    updatedAt: "",
    days: shared.days.map((day, d) => ({
      _id: `shared-day-${d}`,
      dayName: day.dayName,
      musclesWorked: day.musclesWorked,
      warmupOptions: day.warmupOptions,
      explanation: day.explanation,
      exercises: day.exercises.map((ex, e) => ({
        _id: `shared-ex-${d}-${e}`,
        name: ex.name,
        muscleGroup: ex.muscleGroup,
        sets: ex.sets,
        reps: ex.reps,
        repsUnit: ex.repsUnit,
        weightUnit: "kg",
        weight: 0,
        rest: ex.rest,
        tips: ex.tips,
        completed: false,
        videos: [],
        ...(ex.circuitId ? { circuitId: ex.circuitId } : {}),
      })),
    })),
  };
}

type State =
  { kind: "loading" } | { kind: "ready"; routine: RoutineData } | { kind: "gone" } | { kind: "error"; message: string };

/** /r/:code — rutina que alguien compartió. Se guarda pasando por "Crea tu rutina gratis" (registro incluido). */
export default function SharedRoutine() {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      setState({ kind: "ready", routine: toDraft(await fetchSharedRoutine(code)) });
    } catch (err) {
      const error = err as ApiError;
      if (error.status === 404) setState({ kind: "gone" });
      else setState({ kind: "error", message: error.message || "No se pudo cargar la rutina" });
    }
  }, [code]);

  useEffect(() => {
    void load();
  }, [load]);

  const train = (routine: RoutineData) => {
    savePendingTrialRoutine(routine);
    navigate("/empezar");
  };

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-white px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <div className="max-w-lg mx-auto space-y-5">
        <div>
          <p className="text-sm font-semibold text-[#34C759]">My Voice Fit</p>
          <h1 className="mt-1 text-2xl font-bold">Te compartieron una rutina</h1>
        </div>

        {state.kind === "loading" && <Loader />}

        {state.kind === "gone" && (
          <div role="alert" className="space-y-3 rounded-xl border border-[#3A3A3A] bg-[#252525] p-4">
            <p className="text-sm text-[#E0E0E0]">Este enlace ya no está disponible.</p>
            <Link
              to="/empezar"
              className="inline-flex min-h-11 items-center rounded-xl bg-[#34C759] px-4 text-sm font-semibold text-black"
            >
              Crear mi propia rutina
            </Link>
          </div>
        )}

        {state.kind === "error" && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-3 rounded-xl border border-[#EF5350]/30 bg-[#3d2a2a] p-4"
          >
            <p className="text-sm text-[#FF8A80]">{state.message}</p>
            <RetryButton onClick={() => void load()} />
          </div>
        )}

        {state.kind === "ready" && (
          <>
            <RoutineAIDraftSummary routine={state.routine} />
            <div className="space-y-2 rounded-xl border border-[#3C3C3C] bg-[#202020] p-4">
              <Button
                onClick={() => train(state.routine)}
                className="w-full min-h-14 rounded-xl bg-[#34C759] text-base font-semibold text-black border border-[#34C759] touch-manipulation"
              >
                Entrenar esta rutina gratis
              </Button>
              <p className="text-center text-xs text-[#888]">
                Guárdala en tu cuenta, marca tus series y lleva tu progreso.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
