import { readAuthToken } from "./tokenStorage";
import { NETWORK_ERROR_CODE, NETWORK_ERROR_MESSAGE } from "./networkError";

export interface ApiError {
  message: string;
  status?: number;
  /** Código de error del backend cuando viene como string (p. ej. "AI_QUOTA_EXCEEDED"). */
  code?: string;
}

type ApiEnvelope<T> = {
  message?: string;
  data?: T;
  error?: unknown;
};

type RequestOptions = RequestInit & {
  auth?: boolean;
  /** Aborta la petición tras N ms (útil para IA / importación). */
  timeoutMs?: number;
};

const RAW_API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.trim() || "";
const DEFAULT_API_BASE_URL = "https://myvoice-be.vercel.app";
const API_BASE_URL = (RAW_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, "");

const resolveApiUrl = (url: string) => {
  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  if (API_BASE_URL) {
    return `${API_BASE_URL}${url.startsWith("/") ? url : `/${url}`}`;
  }

  return url;
};

let onUnauthorized: (() => void) | null = null;

/**
 * Registra qué hacer cuando una petición autenticada recibe 401 (token expirado o sesión
 * cerrada al cambiar la contraseña). Lo registra el store para no importar Redux aquí.
 */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

export async function apiClient<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const { auth = true, headers, timeoutMs, ...rest } = options;
  const token = readAuthToken();

  const finalHeaders = new Headers(headers || {});
  if (!finalHeaders.has("Content-Type") && rest.body) {
    finalHeaders.set("Content-Type", "application/json");
  }
  if (auth && token) {
    finalHeaders.set("Authorization", `Bearer ${token}`);
  }

  const controller = timeoutMs != null ? new AbortController() : undefined;
  const timeoutId = timeoutMs != null ? window.setTimeout(() => controller?.abort(), timeoutMs) : undefined;

  let response: Response;
  try {
    response = await fetch(resolveApiUrl(url), {
      ...rest,
      headers: finalHeaders,
      signal: controller?.signal ?? rest.signal,
    });
  } catch (fetchError) {
    if (timeoutId != null) window.clearTimeout(timeoutId);
    const isAbort = fetchError instanceof DOMException && fetchError.name === "AbortError";
    // El mensaje se muestra tal cual en varias pantallas: sin red, un aviso en español en vez de "Failed to fetch".
    throw (
      isAbort
        ? { message: "La solicitud tardó demasiado tiempo", status: 408 }
        : { message: NETWORK_ERROR_MESSAGE, status: undefined, code: NETWORK_ERROR_CODE }
    ) as ApiError;
  } finally {
    if (timeoutId != null) window.clearTimeout(timeoutId);
  }

  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await response.json() : await response.text();

  if (!response.ok) {
    const message =
      (typeof payload === "object" && payload && "message" in payload && String(payload.message)) ||
      (typeof payload === "object" && payload && "error" in payload && String(payload.error)) ||
      response.statusText ||
      "Request failed";
    const code =
      typeof payload === "object" && payload && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : undefined;
    if (response.status === 401 && auth && token) onUnauthorized?.();
    throw { message, status: response.status, code } as ApiError;
  }

  if (typeof payload === "object" && payload !== null && "data" in (payload as ApiEnvelope<T>)) {
    return (payload as ApiEnvelope<T>).data as T;
  }

  return payload as T;
}
