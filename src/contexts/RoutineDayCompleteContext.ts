import { createContext, useContext } from "react";
import type { PersonalRecordHit } from "../utils/exerciseHistory";

export type RoutineDayCompletePayload = {
  dayName: string;
  exerciseCount: number;
};

export type RoutineDayCompleteContextValue = {
  notifyDayComplete: (payload: RoutineDayCompletePayload) => void;
  notifyPersonalRecord: (record: PersonalRecordHit) => void;
};

export const RoutineDayCompleteContext = createContext<RoutineDayCompleteContextValue | null>(null);

export function useRoutineDayCompleteNotify(): RoutineDayCompleteContextValue["notifyDayComplete"] | null {
  return useContext(RoutineDayCompleteContext)?.notifyDayComplete ?? null;
}

export function usePersonalRecordNotify(): RoutineDayCompleteContextValue["notifyPersonalRecord"] | null {
  return useContext(RoutineDayCompleteContext)?.notifyPersonalRecord ?? null;
}
