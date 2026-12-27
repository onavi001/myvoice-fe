import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { apiClient } from "./apiClient";

/**
 * Envía al backend los errores de la app en el dispositivo (sin usuario ni datos personales: el backend además
 * limpia correos, tokens y URLs). Así nos enteramos de que algo se rompe antes de que alguien se queje.
 */
export type ClientErrorSource = "render" | "error" | "promise";

/** Una pantalla que falla en bucle no debe mandar cientos de informes. */
export const MAX_REPORTS_PER_SESSION = 10;
const SEND_TIMEOUT_MS = 10_000;
const MESSAGE_MAX = 1000;
const STACK_MAX = 4000;

const sent = new Set<string>();
let sentCount = 0;
let appVersion: Promise<string | undefined> | null = null;

/** Ruido que no es un fallo nuestro: avisos del navegador y errores de scripts de otros dominios sin detalle. */
const IGNORED_MESSAGES = [/^Script error\.?$/i, /ResizeObserver loop/i];
/** Scripts de terceros (anuncios) y extensiones del navegador. */
const IGNORED_SOURCES = /googlesyndication|googletagmanager|google-analytics|doubleclick|-extension:\/\//i;

function getAppVersion(): Promise<string | undefined> {
  if (!Capacitor.isNativePlatform()) return Promise.resolve(undefined);
  appVersion ??= App.getInfo()
    .then((info) => info.version)
    .catch(() => undefined);
  return appVersion;
}

function describe(error: unknown): { message: string; stack?: string } | null {
  if (error instanceof Error) {
    // Cancelaciones (salir de una pantalla mientras carga) no son fallos.
    if (error.name === "AbortError") return null;
    const message = error.message ? `${error.name}: ${error.message}` : error.name;
    return { message, stack: error.stack };
  }
  if (error instanceof DOMException && error.name === "AbortError") return null;
  if (typeof error === "string") return { message: error };
  if (error === undefined || error === null) return { message: "Error desconocido" };
  // Errores de la API ({ message, status }): ya se muestran al usuario; offline o 500 se ven en el backend.
  if (typeof error === "object" && "status" in error && "message" in error) return null;
  try {
    return { message: JSON.stringify(error) ?? String(error) };
  } catch {
    return { message: String(error) };
  }
}

/** Nunca lanza: si no se puede enviar, se pierde y ya. */
export async function reportClientError(error: unknown, source: ClientErrorSource): Promise<void> {
  // En desarrollo los errores se ven en la consola; no deben llenar el registro de producción.
  if (import.meta.env.MODE === "development") return;
  try {
    const described = describe(error);
    if (!described) return;
    const { message, stack } = described;
    if (IGNORED_MESSAGES.some((pattern) => pattern.test(message))) return;
    if (stack && IGNORED_SOURCES.test(stack)) return;
    const key = `${source}|${message}`;
    if (sent.has(key) || sentCount >= MAX_REPORTS_PER_SESSION) return;
    sent.add(key);
    sentCount += 1;

    const version = await getAppVersion();
    await apiClient("/api/client-errors", {
      method: "POST",
      auth: false,
      timeoutMs: SEND_TIMEOUT_MS,
      body: JSON.stringify({
        message: message.slice(0, MESSAGE_MAX),
        ...(stack ? { stack: stack.slice(0, STACK_MAX) } : {}),
        source,
        page: window.location.pathname,
        platform: Capacitor.getPlatform() === "android" ? "android" : "web",
        ...(version ? { appVersion: version } : {}),
      }),
    });
  } catch {
    /* sin conexión o backend caído: no importa */
  }
}

/** Errores sin capturar y promesas rechazadas sin `catch`. Devuelve cómo quitarlo. */
export function installGlobalErrorReporting(): () => void {
  const onError = (event: ErrorEvent) => {
    if (event.filename && IGNORED_SOURCES.test(event.filename)) return;
    void reportClientError(event.error ?? event.message, "error");
  };
  const onRejection = (event: PromiseRejectionEvent) => {
    void reportClientError(event.reason, "promise");
  };
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
  };
}

export function resetErrorReporterForTests() {
  sent.clear();
  sentCount = 0;
  appVersion = null;
}
