import { apiClient } from "../utils/apiClient";

export type AiRequestCounts = { calls: number; ok: number; failed: number };

/** Llamadas a un modelo de Groq en un día, con el cupo diario que quedaba según Groq en la última. */
export type AiModelUsage = {
  model: string;
  calls: number;
  ok: number;
  rateLimited: number;
  notFound: number;
  failed: number;
  limitRequests?: number;
  remainingRequests?: number;
  remainingAt?: string;
};

export type AiUsageDay = {
  /** YYYY-MM-DD (UTC). */
  date: string;
  /** Peticiones de la app: con respuesta de algún modelo (ok) o sin ninguna (failed: se usó el respaldo). */
  requests: { text: AiRequestCounts; vision: AiRequestCounts };
  models: AiModelUsage[];
};

export type AiUsageReport = {
  /** Solo días con uso, del más reciente al más viejo. */
  days: AiUsageDay[];
  /** Umbral del aviso automático: tantas peticiones de hoy sin respuesta y esta parte del total. */
  alert: { minUnanswered: number; unansweredRatio: number };
};

/** Uso de la IA de toda la app (solo admin). */
export function fetchAiUsage(days = 14): Promise<AiUsageReport> {
  return apiClient<AiUsageReport>(`/api/admin/ai-usage?days=${days}`);
}
