/** Código y mensaje con que apiClient rechaza cuando no hay conexión con el servidor. */
export const NETWORK_ERROR_CODE = "NETWORK_ERROR";
export const NETWORK_ERROR_MESSAGE = "No hay conexión con el servidor. Comprueba tu internet.";

/**
 * Fallos que no dependen de la petición y se arreglan solos: sin red, tiempo agotado, servidor caído o límite de
 * peticiones. Con ellos la app sigue con lo guardado en el teléfono en vez de cerrar sesión o mostrar un error.
 */
export function isTransientError(error: unknown): boolean {
  const { code, status } = (error ?? {}) as { code?: string; status?: number };
  if (code === NETWORK_ERROR_CODE) return true;
  return status === 408 || status === 429 || (status !== undefined && status >= 500);
}
