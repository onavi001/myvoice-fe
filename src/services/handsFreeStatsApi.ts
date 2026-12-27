import { apiClient } from "../utils/apiClient";
import type { HandsFreeCommand } from "../utils/handsFreeCommands";

export type HandsFreeEndReason = "permission" | "unavailable";

/** Medición del modo manos libres: solo conteos, nunca lo que dijo la persona. */
export type HandsFreeEvent =
  | { type: "tipShown" }
  | { type: "start"; source: "button" | "tip" }
  | {
      type: "end";
      commands: Partial<Record<HandsFreeCommand, number>>;
      unrecognized: number;
      error?: HandsFreeEndReason;
    };

/** Manda un evento sin esperar respuesta: si falla (sin red, sin sesión), el entreno sigue igual. */
export function reportHandsFreeEvent(event: HandsFreeEvent): void {
  apiClient("/api/hands-free/events", { method: "POST", body: JSON.stringify(event) }).catch(() => {
    /* Es solo medición. */
  });
}

export type HandsFreeUsageDay = {
  /** YYYY-MM-DD (UTC). */
  date: string;
  tipShown: number;
  sessions: number;
  fromTip: number;
  commands: Record<HandsFreeCommand, number>;
  unrecognized: number;
  permissionDenied: number;
  unavailable: number;
};

export type HandsFreeUsageReport = {
  /** Solo días con uso, del más reciente al más viejo. */
  days: HandsFreeUsageDay[];
  users: { total: number; returning: number; activeLast7Days: number };
};

/** Uso del modo manos libres de toda la app (solo admin). */
export function fetchHandsFreeUsage(days = 30): Promise<HandsFreeUsageReport> {
  return apiClient<HandsFreeUsageReport>(`/api/admin/hands-free?days=${days}`);
}
