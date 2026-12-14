import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { RootState } from "../store";
import { isRoutineAiOnboardingDone, markRoutineAiOnboardingDone } from "../utils/onboarding";
import { RoutineAiOnboardingContext, type RoutineAiOnboardingStep } from "./RoutineAiOnboardingContext";

// Solo lo ven usuarios nuevos sin rutinas: se descarga cuando hace falta (con la mascota).
const RoutineAiOnboardingOverlay = lazy(() => import("../components/onboarding/RoutineAiOnboardingOverlay"));

const STEP_ORDER: RoutineAiOnboardingStep[] = ["welcome", "go-ai", "fill-form", "generate", "save"];

function nextStep(current: RoutineAiOnboardingStep): RoutineAiOnboardingStep | null {
  const idx = STEP_ORDER.indexOf(current);
  if (idx < 0 || idx >= STEP_ORDER.length - 1) return null;
  return STEP_ORDER[idx + 1];
}

export function RoutineAiOnboardingProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, token } = useSelector((state: RootState) => state.user);
  const { routines, status: routineStatus } = useSelector((state: RootState) => state.routine);
  const [step, setStep] = useState<RoutineAiOnboardingStep | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const userId = user?._id;

  // La lista de rutinas está vacía mientras se carga (o si falla la carga): la guía espera a que la primera
  // carga de esta cuenta termine bien. Si no, se mostraba un momento a quien ya tenía rutinas.
  const [routinesCheckedFor, setRoutinesCheckedFor] = useState<string | null>(null);
  useEffect(() => {
    if (routineStatus === "succeeded" && userId) setRoutinesCheckedFor(userId);
  }, [routineStatus, userId]);

  const eligible =
    Boolean(token && userId) &&
    routinesCheckedFor === userId &&
    !dismissed &&
    !isRoutineAiOnboardingDone(userId) &&
    routines.length === 0;

  const isActive = eligible && step !== null;

  useEffect(() => {
    if (!eligible || step !== null) return;
    setStep("welcome");
  }, [eligible, step]);

  useEffect(() => {
    if (!eligible || routines.length === 0) return;
    if (userId) markRoutineAiOnboardingDone(userId);
    setStep(null);
    setDismissed(true);
  }, [eligible, routines.length, userId]);

  useEffect(() => {
    if (!isActive || !step) return;
    if (location.pathname === "/routine-AI") {
      if (step === "welcome" || step === "go-ai") {
        setStep(draftReady ? "save" : "fill-form");
      }
    }
  }, [location.pathname, isActive, step, draftReady]);

  useEffect(() => {
    if (!isActive || !draftReady) return;
    if (step === "fill-form" || step === "generate") {
      setStep("save");
    }
  }, [draftReady, isActive, step]);

  const finish = useCallback(() => {
    if (userId) markRoutineAiOnboardingDone(userId);
    setDismissed(true);
    setStep(null);
    setDraftReady(false);
  }, [userId]);

  const advance = useCallback(() => {
    if (!step) return;
    const n = nextStep(step);
    if (!n) {
      finish();
      return;
    }
    if (n === "fill-form" && location.pathname !== "/routine-AI") {
      navigate("/routine-AI");
    }
    setStep(n);
  }, [step, finish, location.pathname, navigate]);

  const skip = useCallback(() => {
    finish();
  }, [finish]);

  const complete = useCallback(() => {
    finish();
  }, [finish]);

  const value = useMemo(
    () => ({
      isActive,
      step,
      advance,
      skip,
      complete,
      setDraftReady,
    }),
    [isActive, step, advance, skip, complete]
  );

  return (
    <RoutineAiOnboardingContext.Provider value={value}>
      {children}
      {isActive && step && (
        <Suspense fallback={null}>
          <RoutineAiOnboardingOverlay step={step} pathname={location.pathname} />
        </Suspense>
      )}
    </RoutineAiOnboardingContext.Provider>
  );
}
