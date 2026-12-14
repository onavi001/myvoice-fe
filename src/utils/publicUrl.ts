import { Capacitor } from "@capacitor/core";

/** Dirección pública de la web (Netlify). */
export const PUBLIC_WEB_URL = "https://myvoice-fit.netlify.app";

/**
 * Origen para enlaces que se comparten con otras personas. En la app Android la página se sirve desde
 * https://localhost, que en otro teléfono no abre nada, así que se usa la web pública.
 */
export function shareableOrigin(): string {
  if (Capacitor.isNativePlatform() || typeof window === "undefined") return PUBLIC_WEB_URL;
  return window.location.origin;
}
