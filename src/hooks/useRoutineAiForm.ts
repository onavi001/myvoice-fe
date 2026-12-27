import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../store";
import { fetchTrainingProfile, saveTrainingProfile } from "../store/trainingProfileSlice";
import type { RoutineAIFormData } from "../components/routine/RoutineAIFormFields";
import {
  INITIAL_ROUTINE_AI_FORM,
  profileFieldsFrom,
  resetRoutineAiForm,
  sameProfileFields,
  type TrainingProfileFields,
} from "../utils/routineAiDraft";

/** Valores con los que otra pantalla abre el formulario (p. ej. la graduación del plan de inicio). */
export type RoutineAiPrefill = Partial<Pick<RoutineAIFormData, "level" | "notes">>;

/**
 * Formulario de "Crear rutina con IA": se rellena con el perfil de entrenamiento guardado
 * y guarda (con debounce) solo los cambios del usuario en esos campos.
 */
export function useRoutineAiForm(prefill?: RoutineAiPrefill) {
  const dispatch = useDispatch<AppDispatch>();
  const { loaded: trainingProfileLoaded, profile: savedTrainingProfile } = useSelector(
    (state: RootState) => state.trainingProfile
  );
  const [formData, setFormData] = useState<RoutineAIFormData>(() => ({ ...INITIAL_ROUTINE_AI_FORM, ...prefill }));
  const profileHydratedRef = useRef(false);
  /** Últimos valores de perfil leídos o enviados: solo se guarda lo que el usuario cambia. */
  const lastSyncedProfileRef = useRef<TrainingProfileFields | null>(null);

  useEffect(() => {
    void dispatch(fetchTrainingProfile());
  }, [dispatch]);

  useEffect(() => {
    if (!trainingProfileLoaded || profileHydratedRef.current) return;
    const hydrated = profileFieldsFrom(savedTrainingProfile);
    setFormData((prev) => ({ ...prev, ...hydrated }));
    lastSyncedProfileRef.current = hydrated;
    profileHydratedRef.current = true;
  }, [trainingProfileLoaded, savedTrainingProfile]);

  useEffect(() => {
    const last = lastSyncedProfileRef.current;
    if (!profileHydratedRef.current || !last) return;
    const current: TrainingProfileFields = {
      biologicalSex: formData.biologicalSex,
      heightCm: formData.heightCm,
      weightKg: formData.weightKg,
      sessionDurationMin: formData.sessionDurationMin,
    };
    if (sameProfileFields(current, last)) return;
    const timer = window.setTimeout(() => {
      lastSyncedProfileRef.current = current;
      void dispatch(saveTrainingProfile(current));
    }, 700);
    return () => window.clearTimeout(timer);
  }, [dispatch, formData.biologicalSex, formData.heightCm, formData.weightKg, formData.sessionDurationMin]);

  const handleChange = (field: keyof RoutineAIFormData, value: string | number) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const resetForm = () => setFormData(resetRoutineAiForm(savedTrainingProfile));

  return { formData, handleChange, resetForm };
}
