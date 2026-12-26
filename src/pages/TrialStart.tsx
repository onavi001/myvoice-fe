import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import Button from "../components/Button";
import Card from "../components/Card";
import RoutineAIWizard from "../components/routine/RoutineAIWizard";
import RoutineAIDraftSummary from "../components/routine/RoutineAIDraftSummary";
import type { RoutineAIFormData } from "../components/routine/RoutineAIFormFields";
import TrialSignupForm, { type TrialSignupData } from "../components/trial/TrialSignupForm";
import type { AppDispatch, RootState } from "../store";
import { loginUser, loginWithGoogle, registerUser } from "../store/userSlice";
import type { RoutineData } from "../models/Routine";
import { generateTrialRoutine } from "../services/trialApi";
import type { ApiError } from "../utils/apiClient";
import { markAiRoutineCreated } from "../utils/achievementMilestones";
import { markDeviceHasAccount } from "../utils/deviceAccount";
import { markRoutineAiOnboardingDone } from "../utils/onboarding";
import { persistRoutineDraft } from "../utils/persistRoutineDraft";
import { INITIAL_ROUTINE_AI_FORM } from "../utils/routineAiDraft";
import { routineNameFor } from "../utils/routineWizard";
import { clearPendingTrialRoutine, readPendingTrialRoutine, savePendingTrialRoutine } from "../utils/trialRoutine";

type GenerateError = { message: string; limitReached: boolean };

const TRIAL_LIMIT_CODES = new Set(["TRIAL_LIMIT_EXCEEDED", "TRIAL_UNAVAILABLE"]);

/**
 * Probar antes de registrarse: unas preguntas y el servidor arma la rutina sin cuenta (a quien empieza, el plan de
 * inicio al instante; si no, la IA). Si le gusta, crea la cuenta para guardarla. Con sesión abierta se guarda
 * directamente.
 */
export default function TrialStart() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { token, user } = useSelector((state: RootState) => state.user);
  const [formData, setFormData] = useState<RoutineAIFormData>(INITIAL_ROUTINE_AI_FORM);
  const [routine, setRoutine] = useState<RoutineData | null>(() => readPendingTrialRoutine());
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<GenerateError | null>(null);
  const [showSignup, setShowSignup] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleChange = (field: keyof RoutineAIFormData, value: string | number) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  const handleGenerate = async () => {
    setGenerating(true);
    setGenerateError(null);
    const name = routineNameFor(formData);
    try {
      // El servidor añade el objetivo al nombre ("… (fuerza)"): se conserva el que corresponde a sus respuestas.
      const draft = { ...(await generateTrialRoutine({ ...formData, name })), name };
      savePendingTrialRoutine(draft);
      setRoutine(draft);
    } catch (err) {
      const error = err as ApiError;
      setGenerateError({
        message: error.message || "No pudimos generar tu rutina. Inténtalo de nuevo.",
        limitReached: TRIAL_LIMIT_CODES.has(error.code ?? ""),
      });
    } finally {
      setGenerating(false);
    }
  };

  const saveToAccount = async (userId: string) => {
    if (!routine) return;
    await persistRoutineDraft(dispatch, routine);
    markRoutineAiOnboardingDone(userId);
    markAiRoutineCreated();
    markDeviceHasAccount();
    clearPendingTrialRoutine();
    navigate("/routine", { replace: true, state: { firstWorkout: true } });
  };

  const handleSaveWithSession = async () => {
    if (!user) return;
    setSaving(true);
    setSaveError(null);
    try {
      await saveToAccount(user._id);
    } catch (err) {
      setSaveError((err as { message?: string })?.message || "No se pudo guardar la rutina. Inténtalo de nuevo.");
      setSaving(false);
    }
  };

  const handleSignup = async (data: TrialSignupData) => {
    setSaving(true);
    setSaveError(null);
    try {
      await dispatch(registerUser(data)).unwrap();
    } catch (err) {
      setSaveError(typeof err === "string" && err ? err : "No se pudo crear la cuenta. Revisa tus datos.");
      setSaving(false);
      return;
    }
    try {
      const session = await dispatch(loginUser({ email: data.email, password: data.password })).unwrap();
      await saveToAccount(session.user._id);
    } catch (err) {
      const message = typeof err === "string" ? err : (err as { message?: string })?.message;
      // La cuenta ya existe: la rutina sigue guardada en esta sesión del navegador para reintentar al entrar.
      setSaveError(
        `Tu cuenta se creó, pero no pudimos guardar la rutina${message ? `: ${message}` : ""}. Inicia sesión para guardarla.`
      );
      setSaving(false);
    }
  };

  const handleGoogle = async (idToken: string) => {
    setSaving(true);
    setSaveError(null);
    try {
      const session = await dispatch(loginWithGoogle({ idToken })).unwrap();
      await saveToAccount(session.user._id);
    } catch (err) {
      const message = typeof err === "string" ? err : (err as { message?: string })?.message;
      setSaveError(message || "No se pudo entrar con Google. Inténtalo de nuevo.");
      setSaving(false);
    }
  };

  const discard = () => {
    clearPendingTrialRoutine();
    setRoutine(null);
    setShowSignup(false);
    setSaveError(null);
  };

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-white px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <div className="max-w-lg mx-auto">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-[#34C759]">{routine ? "Guarda tu rutina" : "Crea tu rutina gratis"}</h1>
          {!token && (
            <Link to="/login" className="text-sm text-[#B0B0B0] underline-offset-2 hover:underline">
              Ya tengo cuenta
            </Link>
          )}
        </div>

        {!routine ? (
          <Card className="bg-[#252525] border-2 border-[#4A4A4A] p-4 sm:p-5 rounded-xl shadow-md">
            <RoutineAIWizard
              formData={formData}
              onChange={handleChange}
              onGenerate={() => void handleGenerate()}
              generating={generating}
              allowTemplates={false}
            />
            {generateError && (
              <div role="alert" className="mt-4 space-y-2 rounded-xl border border-[#EF5350]/30 bg-[#3d2a2a] p-3">
                <p className="text-sm text-[#FF8A80]">{generateError.message}</p>
                {generateError.limitReached && (
                  <Link
                    to="/login"
                    state={{ register: true }}
                    className="inline-flex min-h-11 items-center rounded-xl bg-[#34C759] px-4 text-sm font-semibold text-black"
                  >
                    Crear cuenta
                  </Link>
                )}
              </div>
            )}
          </Card>
        ) : (
          <div className="space-y-5 pb-8">
            <RoutineAIDraftSummary routine={routine} />

            <div className="space-y-3 rounded-xl border border-[#3C3C3C] bg-[#202020] p-4">
              {token ? (
                <Button
                  onClick={() => void handleSaveWithSession()}
                  disabled={saving}
                  className="w-full min-h-14 rounded-xl bg-[#34C759] text-base font-semibold text-black border border-[#34C759] disabled:opacity-50 touch-manipulation"
                >
                  {saving ? "Guardando…" : "Guardar y empezar"}
                </Button>
              ) : (
                <>
                  <Button
                    onClick={() => setShowSignup((open) => !open)}
                    aria-expanded={showSignup}
                    aria-controls="trial-signup"
                    className="w-full min-h-14 rounded-xl bg-[#34C759] text-base font-semibold text-black border border-[#34C759] touch-manipulation"
                  >
                    Guardar mi rutina gratis
                  </Button>
                  {showSignup && (
                    <div id="trial-signup">
                      <TrialSignupForm
                        busy={saving}
                        error={saveError}
                        onSubmit={(data) => void handleSignup(data)}
                        onGoogle={(idToken) => void handleGoogle(idToken)}
                      />
                    </div>
                  )}
                </>
              )}
              {token && saveError && (
                <p role="alert" className="text-sm text-[#FF8A80]">
                  {saveError}
                </p>
              )}
              <Button
                variant="outline"
                onClick={discard}
                disabled={saving}
                className="w-full min-h-12 rounded-xl text-sm"
              >
                Descartar y responder de nuevo
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
