import { createContext, useContext } from "react";

export type RoutineDayCompletePayload = {
  dayName: string;
  exerciseCount: number;
};

export type RoutineDayCompleteContextValue = {
  notifyDayComplete: (payload: RoutineDayCompletePayload) => void;
};

export const RoutineDayCompleteContext = createContext<RoutineDayCompleteContextValue | null>(null);

export function useRoutineDayCompleteNotify(): RoutineDayCompleteContextValue["notifyDayComplete"] | null {
  return useContext(RoutineDayCompleteContext)?.notifyDayComplete ?? null;
}
