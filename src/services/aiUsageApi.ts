import { apiClient } from "../utils/apiClient";
import { applyServerAiUsage, type ServerAiUsage } from "../utils/freemium";
import { setAiRoutineCreatedFromServer } from "../utils/achievementMilestones";

/** Trae el uso de IA del mes y la medalla de IA de la cuenta desde el backend. Falla en silencio. */
export async function syncAiUsageFromServer(): Promise<void> {
  try {
    const usage = await apiClient<ServerAiUsage>("/api/profile/ai-usage");
    applyServerAiUsage(usage);
    // La medalla "Rutina con IA" es de la cuenta; antes se guardaba por dispositivo y pasaba a otras cuentas.
    if (typeof usage.hasCreatedAiRoutine === "boolean") setAiRoutineCreatedFromServer(usage.hasCreatedAiRoutine);
  } catch {
    // Sin red o backend viejo: seguimos con el contador local.
  }
}
