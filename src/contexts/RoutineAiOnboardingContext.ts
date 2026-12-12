import { createContext, useContext } from "react";

export type RoutineAiOnboardingStep =
  | "welcome"
  | "go-ai"
  | "fill-form"
  | "generate"
  | "save";

export type RoutineAiOnboardingContextValue = {
  isActive: boolean;
  step: RoutineAiOnboardingStep | null;
  advance: () => void;
  skip: () => void;
  complete: () => void;
  setDraftReady: (ready: boolean) => void;
};

export const RoutineAiOnboardingContext = createContext<RoutineAiOnboardingContextValue | null>(
  null
);

export function useRoutineAiOnboarding(): RoutineAiOnboardingContextValue {
  const ctx = useContext(RoutineAiOnboardingContext);
  if (!ctx) {
    return {
      isActive: false,
      step: null,
      advance: () => undefined,
      skip: () => undefined,
      complete: () => undefined,
      setDraftReady: () => undefined,
    };
  }
  return ctx;
}
