import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { AppDispatch } from "../store";
import {
  createDay,
  createRoutine,
  generateRoutine,
  generateRoutineFromImport,
  ThunkError,
} from "../store/routineSlice";
import type { RoutineImportPayload } from "../components/routine/RoutineAIImportSection";
import type { RoutineAIFormData } from "../components/routine/RoutineAIFormFields";
import { IRoutine, RoutineData } from "../models/Routine";
import { preloadRoutineInterstitial, showRoutineGeneratedInterstitial } from "../services/ads/admob";
import {
  AI_QUOTA_EXCEEDED,
  canUseFeature,
  markFeatureExhausted,
  recordFeatureUsage,
  UsageFeature,
} from "../utils/freemium";
import { markAiRoutineCreated } from "../utils/achievementMilestones";
import { validateAndAdjustDay } from "../utils/routineAiDraft";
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

  useEffect(() => {
    void preloadRoutineInterstitial();
  }, []);

  useEffect(() => {
    if (isGenerating) {
      setDraftReady(false);
    }
  }, [isGenerating, setDraftReady]);

  const finishGeneration = (routine: RoutineData) => {
    setCurrentRoutine(routine);
    setIsGenerating(false);
    setDraftReady(true);
    void showRoutineGeneratedInterstitial();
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
      recordFeatureUsage(feature);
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

  const handleGenerate = () =>
    runAiRequest("aiGenerate", () => dispatch(generateRoutine(formData)).unwrap(), "Error al generar la rutina");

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
    const totalDays = currentRoutine.days.length;
    try {
      const routineResult = await dispatch(
        createRoutine({
          name: routineName,
          days: [],
          notes: formData.notes,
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
      setTimeout(() => navigate("/routine"), 1000);
    } catch (err) {
      const error = err as ThunkError;
      if (error.status === 401) {
        navigate("/login");
      } else if (routineId && daysSaved > 0 && daysSaved < totalDays) {
        setToast({
          message: `Se guardó la rutina con ${daysSaved} de ${totalDays} días. Completa el resto en Mis rutinas.`,
          type: "error",
        });
        setTimeout(() => navigate("/routine"), 2000);
      } else if (routineId && daysSaved === 0) {
        setToast({
          message: "Se creó la rutina vacía. Añade los días desde Mis rutinas o intenta guardar de nuevo.",
          type: "error",
        });
      } else {
        setToast({
          message: error.message || "Error al guardar la rutina",
          type: "error",
        });
      }
    } finally {
      setLoadingState((prev) => ({ ...prev, saving: false }));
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
