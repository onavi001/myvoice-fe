import { useCallback, useMemo, useState, type ReactNode } from "react";
import RoutineCompleteCelebrate from "../components/routine/RoutineCompleteCelebrate";
import {
  RoutineDayCompleteContext,
  type RoutineDayCompletePayload,
} from "./RoutineDayCompleteContext";

export function RoutineDayCompleteProvider({ children }: { children: ReactNode }) {
  const [celebration, setCelebration] = useState<RoutineDayCompletePayload | null>(null);

  const notifyDayComplete = useCallback((payload: RoutineDayCompletePayload) => {
    setCelebration(payload);
  }, []);

  const dismiss = useCallback(() => setCelebration(null), []);

  const value = useMemo(() => ({ notifyDayComplete }), [notifyDayComplete]);

  return (
    <RoutineDayCompleteContext.Provider value={value}>
      {children}
      {celebration ? (
        <RoutineCompleteCelebrate
          dayName={celebration.dayName}
          exerciseCount={celebration.exerciseCount}
          onDismiss={dismiss}
        />
      ) : null}
    </RoutineDayCompleteContext.Provider>
  );
}
