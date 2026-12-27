import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { AppDispatch } from "../store";
import {
  createDay,
  createRoutine,
  deleteRoutine,
  generateRoutine,
  generateRoutineFromImport,
  ThunkError,
} from "../store/routineSlice";
import type { RoutineImportPayload } from "../components/routine/RoutineAIImportSection";
import type { RoutineAIFormData } from "../components/routine/RoutineAIFormFields";
import { IRoutine, RoutineData } from "../models/Routine";
import {
  AI_QUOTA_EXCEEDED,
  canUseFeature,
  markFeatureExhausted,
  recordFeatureUsage,
  UsageFeature,
} from "../utils/freemium";
import { markAiRoutineCreated } from "../utils/achievementMilestones";
import { validateAndAdjustDay } from "../utils/routineAiDraft";
import { starterFlag } from "../utils/persistRoutineDraft";
import { routineNameFor } from "../utils/routineWizard";
import { useRoutineAiOnboarding } from "../contexts/RoutineAiOnboardingContext";

type LoadingState = {
  generating: boolean;
  saving: boolean;
};

export type RoutineAiToast = { message: string; type: "success" | "error" } | null;

/** Genera (desde el formulario o importando) el borrador de rutina con IA y lo guarda. */
export function useRoutineAiDraft(formData: RoutineAIFormData) {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { setDraftReady, complete: completeOnboarding } = useRoutineAiOnboarding();
  const [currentRoutine, setCurrentRoutine] = useState<RoutineData | null>(null);
  const [isGenerating, setIsGenerating] = useState(true);
  const [loadingState, setLoadingState] = useState<LoadingState>({ generating: false, saving: false });
  const [toast, setToast] = useState<RoutineAiToast>(null);
  const [freemiumFeature, setFreemiumFeature] = useState<UsageFeature | null>(null);

  // Vuelta a Mis rutinas tras guardar. Se cancela al salir: si el usuario ya se fue a otra pantalla, no se le saca.
  const backToRoutinesTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const goBackToRoutinesIn = (ms: number) => {
    backToRoutinesTimer.current = setTimeout(() => navigate("/routine"), ms);
  };
  useEffect(
    () => () => {
      if (backToRoutinesTimer.current) clearTimeout(backToRoutinesTimer.current);
    },
    []
  );

  useEffect(() => {
    if (isGenerating) {
      setDraftReady(false);
    }
  }, [isGenerating, setDraftReady]);

  const finishGeneration = (routine: RoutineData) => {
    setCurrentRoutine(routine);
    setIsGenerating(false);
    setDraftReady(true);
  };

  /** Comprueba la cuota, ejecuta la petición de IA y traduce sus errores (401, cuota, resto). */
  const runAiRequest = async (feature: UsageFeature, request: () => Promise<RoutineData>, fallbackMessage: string) => {
    if (!canUseFeature(feature)) {
      setFreemiumFeature(feature);
      return;
    }
    setLoadingState((prev) => ({ ...prev, generating: true }));
    setToast(null);
    try {
      const routine = await request();
      // El servidor no cobra el plan de inicio ni la rutina base sin IA: el contador local tampoco.
      if (!routine.starterPlan && !routine.aiFallback) recordFeatureUsage(feature);
      finishGeneration(routine);
    } catch (err) {
      const error = err as ThunkError;
      if (error.status === 401) {
        navigate("/login");
      } else if (error.code === AI_QUOTA_EXCEEDED) {
        markFeatureExhausted(feature);
        setFreemiumFeature(feature);
      } else {
        setToast({
          message: error.message || fallbackMessage,
          type: "error",
        });
      }
    } finally {
      setLoadingState((prev) => ({ ...prev, generating: false }));
    }
  };

  const handleGenerate = () => {
    const payload = { ...formData, name: routineNameFor(formData) };
    return runAiRequest(
      "aiGenerate",
      // El servidor añade el objetivo al nombre ("… (hipertrofia)"): el borrador conserva el que eligió el usuario.
      async () => ({ ...(await dispatch(generateRoutine(payload)).unwrap()), name: payload.name }),
      "Error al generar la rutina"
    );
  };

  const handleImport = (payload: RoutineImportPayload) =>
    runAiRequest(
      "aiImport",
      () =>
        dispatch(
          generateRoutineFromImport({
            name: payload.name,
            notes: payload.notes,
            extractedText: payload.extractedText,
            images: [],
          })
        ).unwrap(),
      "No se pudo importar la rutina"
    );

  const handleSaveRoutine = async () => {
    if (!currentRoutine) return;
    const routineName = currentRoutine.name.trim();
    if (!routineName) return;

    setLoadingState((prev) => ({ ...prev, saving: true }));
    setToast(null);
    let routineId: string | null = null;
    let daysSaved = 0;
    // Al guardar (aunque sea en parte) se vuelve a Mis rutinas: el botón sigue desactivado para no crear otra copia.
    let leaving = false;
    const totalDays = currentRoutine.days.length;
    try {
      const routineResult = await dispatch(
        createRoutine({
          name: routineName,
          days: [],
          notes: formData.notes,
          ...starterFlag(currentRoutine),
        } as unknown as IRoutine)
      ).unwrap();
      routineId = routineResult._id.toString();

      for (const day of currentRoutine.days) {
        const adjustedDay = validateAndAdjustDay(day);
        await dispatch(createDay({ routineId, dayData: adjustedDay })).unwrap();
        daysSaved += 1;
      }

      markAiRoutineCreated();
      setToast({ message: "Rutina guardada correctamente", type: "success" });
      completeOnboarding();
      leaving = true;
      goBackToRoutinesIn(1000);
    } catch (err) {
      const error = err as ThunkError;
      if (error.status === 401) {
        navigate("/login");
      } else if (routineId && daysSaved > 0 && daysSaved < totalDays) {
        setToast({
          message: `Se guardó la rutina con ${daysSaved} de ${totalDays} días. Completa el resto en Mis rutinas.`,
          type: "error",
        });
        leaving = true;
        goBackToRoutinesIn(2000);
      } else if (routineId && daysSaved === 0) {
        // Sin días la rutina no sirve: se borra para que reintentar no deje una copia vacía.
        try {
          await dispatch(deleteRoutine(routineId)).unwrap();
          setToast({
            message: `No se pudo guardar la rutina${error.message ? `: ${error.message}` : ""}. Inténtalo de nuevo.`,
            type: "error",
          });
        } catch {
          setToast({
            message: "Se creó la rutina vacía. Bórrala o añade los días desde Mis rutinas.",
            type: "error",
          });
        }
      } else {
        setToast({
          message: error.message || "Error al guardar la rutina",
          type: "error",
        });
      }
    } finally {
      if (!leaving) setLoadingState((prev) => ({ ...prev, saving: false }));
    }
  };

  const discardDraft = () => {
    setCurrentRoutine(null);
    setIsGenerating(true);
  };

  return {
    currentRoutine,
    setCurrentRoutine,
    isGenerating,
    loadingState,
    toast,
    setToast,
    freemiumFeature,
    setFreemiumFeature,
    handleGenerate,
    handleImport,
    handleSaveRoutine,
    discardDraft,
  };
}
