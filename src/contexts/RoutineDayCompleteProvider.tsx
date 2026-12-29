import { useCallback, useMemo, useState, type ReactNode } from "react";
import RoutineCompleteCelebrate from "../components/routine/RoutineCompleteCelebrate";
import PersonalRecordToast from "../components/routine/PersonalRecordToast";
import type { PersonalRecordHit } from "../utils/exerciseHistory";
import { recordLine, speak } from "../utils/voiceCoach";
import { maybeRequestReview, recordWorkoutForReview } from "../utils/reviewPrompt";
import { RoutineDayCompleteContext, type RoutineDayCompletePayload } from "./RoutineDayCompleteContext";

export function RoutineDayCompleteProvider({ children }: { children: ReactNode }) {
  const [celebration, setCelebration] = useState<RoutineDayCompletePayload | null>(null);
  const [record, setRecord] = useState<PersonalRecordHit | null>(null);

  const notifyDayComplete = useCallback((payload: RoutineDayCompletePayload) => {
    setCelebration(payload);
    recordWorkoutForReview();
  }, []);

  const notifyPersonalRecord = useCallback((hit: PersonalRecordHit) => {
    setRecord(hit);
    speak(recordLine(hit));
  }, []);

  // La reseña se pide al cerrar la felicitación: el mejor momento y sin tapar la celebración.
  const dismiss = useCallback(() => {
    setCelebration(null);
    maybeRequestReview();
  }, []);
  const dismissRecord = useCallback(() => setRecord(null), []);

  const value = useMemo(() => ({ notifyDayComplete, notifyPersonalRecord }), [notifyDayComplete, notifyPersonalRecord]);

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
      {record ? <PersonalRecordToast record={record} onDismiss={dismissRecord} /> : null}
    </RoutineDayCompleteContext.Provider>
  );
}
