import type { RoutineAIFormData } from "../components/routine/RoutineAIFormFields";
import type { RoutineData } from "../models/Routine";
import { AI_REQUEST_TIMEOUT_MS } from "../store/routine/routineShared";
import { apiClient } from "../utils/apiClient";

/** Rutina con IA sin cuenta: el servidor no la guarda y limita las pruebas por día. */
export async function generateTrialRoutine(input: RoutineAIFormData): Promise<RoutineData> {
  return apiClient<RoutineData>("/api/trial/routine", {
    method: "POST",
    body: JSON.stringify(input),
    timeoutMs: AI_REQUEST_TIMEOUT_MS,
  });
}
