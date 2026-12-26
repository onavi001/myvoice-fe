import { apiClient } from "../utils/apiClient";

export type FunnelCounts = {
  registered: number;
  createdRoutine: number;
  trained: number;
  week2Eligible: number;
  returnedWeek2: number;
};

export type GrowthCohort = FunnelCounts & { weekStart: string };

/** Embudo del plan de inicio, por plan creado en el periodo. */
export type StarterFunnel = {
  plans: number;
  firstWorkout: number;
  threeWorkouts: number;
  week2Eligible: number;
  returnedWeek2: number;
  leveledUp: number;
};

export type GrowthFunnel = {
  weeks: number;
  cohorts: GrowthCohort[];
  totals: FunnelCounts;
  activeLast7Days: number;
  /** Falta si el servidor es anterior al plan de inicio. */
  starter?: StarterFunnel;
};

/** Embudo de usuarios nuevos por semana de registro (solo admin). */
export async function fetchGrowthFunnel(weeks: number): Promise<GrowthFunnel> {
  return apiClient<GrowthFunnel>(`/api/admin/growth?weeks=${weeks}`);
}
