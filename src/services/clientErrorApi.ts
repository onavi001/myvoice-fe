import { apiClient } from "../utils/apiClient";

/** Un grupo de errores de la app tal como lo guarda el backend (sin usuario ni datos personales). */
export type ClientErrorGroup = {
  _id: string;
  message: string;
  source: "render" | "error" | "promise";
  stack?: string;
  page: string;
  platform: "android" | "web";
  appVersion?: string;
  count: number;
  firstSeen: string;
  lastSeen: string;
};

export async function fetchClientErrors(): Promise<ClientErrorGroup[]> {
  const data = await apiClient<{ errors: ClientErrorGroup[] }>("/api/admin/client-errors");
  return data.errors;
}

/** Borra el grupo: si vuelve a pasar, aparece como nuevo. */
export async function resolveClientError(id: string): Promise<void> {
  await apiClient(`/api/admin/client-errors/${encodeURIComponent(id)}`, { method: "DELETE" });
}
