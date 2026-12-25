import { apiClient, type ApiError } from "../utils/apiClient";
import { normalizeApiErrorMessage } from "../utils/apiErrors";
import { AI_QUOTA_EXCEEDED, markFeatureExhausted, recordFeatureUsage } from "../utils/freemium";

/** Zonas con molestia y equipo: deben coincidir con el validador del backend. */
export const PAIN_AREAS = [
  "hombro",
  "codo",
  "muñeca",
  "cuello",
  "espalda baja",
  "cadera",
  "rodilla",
  "tobillo",
] as const;
export const EQUIPMENT_OPTIONS = ["casa", "mancuernas", "sin equipo"] as const;

export type PainArea = (typeof PAIN_AREAS)[number];
export type EquipmentOption = (typeof EQUIPMENT_OPTIONS)[number];

export type SessionAdjustInput = {
  minutes?: number;
  pain?: PainArea[];
  equipment?: EquipmentOption;
  busy?: string;
  note?: string;
};

export type AdjustedExercise = {
  name: string;
  sets: number;
  reps: number;
  repsUnit: "count" | "seconds";
  weight: number;
  weightUnit: "kg" | "lb";
  rest: string;
  tips: string[];
  muscleGroup: string[];
};

export type SessionChange = {
  exerciseId: string;
  action: "modify" | "replace";
  why: string;
  before: AdjustedExercise;
  after: AdjustedExercise;
};

export type SessionProposal = {
  summary: string;
  source: "ai" | "rules";
  changes: SessionChange[];
};

/** Error con código: QUOTA si se pasó el límite mensual. */
export class SessionAdjustError extends Error {
  constructor(
    message: string,
    readonly code?: "QUOTA",
    readonly status?: number
  ) {
    super(message);
  }
}

/** Propuesta de la IA para la sesión de hoy. No cambia nada en la rutina. */
export async function requestSessionAdjustment(dayId: string, input: SessionAdjustInput): Promise<SessionProposal> {
  try {
    const proposal = await apiClient<SessionProposal>(`/api/days/${dayId}/adjust`, {
      method: "POST",
      body: JSON.stringify(input),
      timeoutMs: 60_000,
    });
    // Las propuestas hechas solo con reglas también cuentan en el servidor: salió bien.
    recordFeatureUsage("aiAdjustSession");
    return proposal;
  } catch (err) {
    const error = err as ApiError;
    if (error.code === AI_QUOTA_EXCEEDED) {
      markFeatureExhausted("aiAdjustSession");
      throw new SessionAdjustError(error.message, "QUOTA", error.status);
    }
    throw new SessionAdjustError(
      normalizeApiErrorMessage(err, "No pudimos ajustar la sesión. Inténtalo de nuevo.", { aiLongRunning: true }),
      undefined,
      error.status
    );
  }
}

/** Fin del día local: el ajuste dura hasta entonces. */
export function endOfLocalDay(now: Date = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
}

/** ¿El día tiene un ajuste vigente? */
export function isAdjustmentActive(adjustment: { expiresAt: string } | null | undefined, now = new Date()): boolean {
  if (!adjustment) return false;
  const expires = new Date(adjustment.expiresAt).getTime();
  return Number.isFinite(expires) && expires > now.getTime();
}
