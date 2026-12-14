import { getUsageCount } from "./freemium";

export const AI_ROUTINE_KEY = "mv_achievement_ai_routine_v1";

export function markAiRoutineCreated() {
  localStorage.setItem(AI_ROUTINE_KEY, "true");
}

/** Lo que dice el servidor para la cuenta: reemplaza lo guardado en el dispositivo. */
export function setAiRoutineCreatedFromServer(created: boolean) {
  if (created) localStorage.setItem(AI_ROUTINE_KEY, "true");
  else localStorage.removeItem(AI_ROUTINE_KEY);
}

export function hasAiRoutineCreated(): boolean {
  if (localStorage.getItem(AI_ROUTINE_KEY) === "true") return true;
  return getUsageCount("aiGenerate") > 0 || getUsageCount("aiImport") > 0;
}
