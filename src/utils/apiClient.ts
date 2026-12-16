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

/** Lee el cuerpo. Puede ser ilegible: JSON cortado, o una página de error del proxy con la cabecera de JSON. */
async function readPayload(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return response.text();
  const text = await response.text();
  if (text === "") return "";
  try {
    return JSON.parse(text);
  } catch {
    // Un error del servidor conserva su estado; una respuesta correcta que no se puede leer llegó incompleta.
    if (response.ok) throw new TypeError("Respuesta incompleta");
    return "";
  }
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

  // El tiempo límite cubre también la lectura del cuerpo: con mala señal las cabeceras pueden llegar y el
  // cuerpo quedarse a medias.
  let response: Response;
  let payload: unknown;
  try {
    response = await fetch(resolveApiUrl(url), {
      ...rest,
      headers: finalHeaders,
      signal: controller?.signal ?? rest.signal,
    });
    payload = await readPayload(response);
  } catch (fetchError) {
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
