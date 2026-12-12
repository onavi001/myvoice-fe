import { apiClient } from "../utils/apiClient";
import { applyServerAiUsage, type ServerAiUsage } from "../utils/freemium";

/** Trae el uso de IA del mes desde el backend y lo aplica al contador local. Falla en silencio. */
export async function syncAiUsageFromServer(): Promise<void> {
  try {
    applyServerAiUsage(await apiClient<ServerAiUsage>("/api/profile/ai-usage"));
  } catch {
    // Sin red o backend viejo: seguimos con el contador local.
  }
}
