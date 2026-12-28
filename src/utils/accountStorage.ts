import { PROGRESS_ROUTINE_STORAGE_KEY } from "./progressOverview";
import { AI_ROUTINE_KEY } from "./achievementMilestones";
import { clearAccountAiUsage } from "./freemium";
import { cancelFirstWeekNudges } from "./firstWeekNudges";
import { CHALLENGE_INVITE_HIDDEN_KEY } from "./challenge";
import { cancelChallengeNudges } from "./challengeNudges";
import { cancelWeeklyGoalNudge } from "./weeklyGoalNudge";
import { OFFLINE_QUEUE_KEY } from "./offlineQueue";
import { OFFLINE_CACHE_KEYS } from "./offlineCache";

export const CHATBOT_STORAGE_KEY = "chatbotMessages";

/**
 * Datos de la cuenta guardados en el dispositivo que no se vuelven a pedir al servidor. Se borran al cerrar
 * sesión: si no, quien entre después en el mismo navegador o teléfono vería la conversación con el Coach IA
 * de la cuenta anterior y heredaría su rutina y día elegidos, su uso de IA y su medalla "Rutina con IA". Las preferencias del dispositivo (recordatorios)
 * y lo que va por id de rutina (medallas, rachas) se mantienen.
 */
const ACCOUNT_KEYS = [
  CHATBOT_STORAGE_KEY,
  "routineId",
  "dayId",
  PROGRESS_ROUTINE_STORAGE_KEY,
  AI_ROUTINE_KEY,
  CHALLENGE_INVITE_HIDDEN_KEY,
  OFFLINE_QUEUE_KEY,
  ...OFFLINE_CACHE_KEYS,
];

export function clearAccountLocalData(): void {
  for (const key of ACCOUNT_KEYS) localStorage.removeItem(key);
  clearAccountAiUsage();
  cancelFirstWeekNudges().catch(() => {
    /* Sin permiso o fuera de la app no hay avisos que cancelar. */
  });
  cancelChallengeNudges().catch(() => {
    /* Igual que arriba. */
  });
  cancelWeeklyGoalNudge().catch(() => {
    /* Igual que arriba. */
  });
}
