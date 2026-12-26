const entrenos = (count: number) => (count === 1 ? "entreno" : "entrenos");

/**
 * Texto de la meta semanal. Una racha diaria se rompe y desanima a quien empieza; la semana perdona un día malo.
 */
export function weeklyGoalCopy(done: number, goal: number): { title: string; detail: string; met: boolean } {
  if (goal > 0 && done >= goal) {
    return {
      title: `¡Meta de la semana cumplida! ${goal} de ${goal}`,
      detail: "Lo que entrenes de más esta semana es extra.",
      met: true,
    };
  }
  const missing = goal - done;
  return {
    title: `Meta de la semana: ${done} de ${goal} ${entrenos(goal)}`,
    detail:
      done === 0
        ? "Cualquier día de la semana cuenta."
        : `Te ${missing === 1 ? "falta" : "faltan"} ${missing}. Si un día no puedes, no pasa nada: la semana sigue.`,
    met: false,
  };
}
