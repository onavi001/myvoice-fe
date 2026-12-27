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
  /** Falta si el servidor es anterior a la graduación. */
  graduated?: number;
};

/** Embudo del reto de 30 días, por persona apuntada en el periodo. */
export type ChallengeFunnel = {
  joined: number;
  trained: number;
  /** Llegaron a la mitad de la meta (6 días). */
  halfway: number;
  completed: number;
  /** Ya pasaron sus 30 días: el denominador de `completed`. */
  ended: number;
};

export type GrowthFunnel = {
  weeks: number;
  cohorts: GrowthCohort[];
  totals: FunnelCounts;
  activeLast7Days: number;
  /** Falta si el servidor es anterior al plan de inicio. */
  starter?: StarterFunnel;
  /** Falta si el servidor es anterior al reto. */
  challenge?: ChallengeFunnel;
};

/** Embudo de usuarios nuevos por semana de registro (solo admin). */
export async function fetchGrowthFunnel(weeks: number): Promise<GrowthFunnel> {
  return apiClient<GrowthFunnel>(`/api/admin/growth?weeks=${weeks}`);
}
