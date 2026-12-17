import type { ApiError } from "./apiClient";
import { NETWORK_ERROR_CODE } from "./networkError";

const AI_TIMEOUT_MESSAGE =
  "La operación con IA tardó demasiado. Prueba con menos fotos, un PDF más corto o de nuevo en unos minutos.";

export function normalizeApiErrorMessage(
  error: unknown,
  fallback: string,
  options?: { aiLongRunning?: boolean }
): string {
  const err = error as ApiError & { name?: string };
  const status = err?.status;
  const raw = typeof err?.message === "string" ? err.message.trim() : "";

  if (
    status === 504 ||
    status === 408 ||
    err?.name === "AbortError" ||
    raw.toLowerCase().includes("gateway timeout") ||
    raw.toLowerCase().includes("timed out")
  ) {
    return options?.aiLongRunning ? AI_TIMEOUT_MESSAGE : "El servidor tardó demasiado. Intenta de nuevo en un momento.";
  }

  if (status === 429 || raw.includes("RATE_LIMIT") || raw.includes("Demasiadas solicitudes")) {
    // El servidor explica qué límite se alcanzó y cuándo volver (el mensual de IA, las búsquedas del día…):
    // antes todos se mostraban como "espera unos minutos". El genérico queda para respuestas sin motivo.
    const hasReason = raw && raw !== "Request failed" && !/too many requests|RATE_LIMIT/i.test(raw);
    return hasReason ? raw : "Demasiadas solicitudes. Espera unos minutos e inténtalo de nuevo.";
  }

  if (status === 401) {
    return raw || "Sesión expirada. Inicia sesión de nuevo.";
  }

  if (
    err?.code === NETWORK_ERROR_CODE ||
    raw === "Failed to fetch" ||
    raw.includes("NetworkError") ||
    raw.includes("Load failed") ||
    raw.includes("network")
  ) {
    return options?.aiLongRunning
      ? "No se pudo completar la solicitud. Comprueba tu conexión e inténtalo de nuevo."
      : "No hay conexión con el servidor. Comprueba tu internet.";
  }

  if (raw && raw !== "Request failed") {
    return raw;
  }

  return fallback;
}

export function toThunkError(
  error: unknown,
  fallback: string,
  options?: { aiLongRunning?: boolean }
): { message: string; status?: number; code?: string } {
  const apiError = error as ApiError;
  return {
    message: normalizeApiErrorMessage(error, fallback, options),
    status: apiError?.status,
    code: apiError?.code,
  };
}
