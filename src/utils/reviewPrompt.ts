import { InAppReview } from "@capacitor-community/in-app-review";
import { isNativeAndroid } from "./platform";

/**
 * Ventana de reseña de Google Play («In-App Review»): se pide al cerrar la felicitación de un entreno terminado, a
 * partir del tercero, y como mucho una vez cada REVIEW_RETRY_DAYS. Google decide si la muestra (tiene su propio
 * límite y no la vuelve a enseñar a quien ya calificó), así que no se pregunta nada antes: sus reglas lo prohíben.
 * Es del dispositivo, no de la cuenta: no se borra al cerrar sesión.
 */
export const REVIEW_PROMPT_KEY = "mv_review_prompt";
export const REVIEW_MIN_WORKOUTS = 3;
export const REVIEW_RETRY_DAYS = 120;

const DAY_MS = 24 * 60 * 60 * 1000;

type ReviewPromptState = { workouts: number; askedAt: number | null };

function readState(): ReviewPromptState {
  try {
    const raw = JSON.parse(localStorage.getItem(REVIEW_PROMPT_KEY) ?? "null") as Partial<ReviewPromptState> | null;
    const workouts = typeof raw?.workouts === "number" && raw.workouts >= 0 ? Math.floor(raw.workouts) : 0;
    const askedAt = typeof raw?.askedAt === "number" && Number.isFinite(raw.askedAt) ? raw.askedAt : null;
    return { workouts, askedAt };
  } catch {
    return { workouts: 0, askedAt: null };
  }
}

function writeState(state: ReviewPromptState): void {
  try {
    localStorage.setItem(REVIEW_PROMPT_KEY, JSON.stringify(state));
  } catch {
    /* Sin espacio o almacenamiento bloqueado: como mucho se pide otra vez. */
  }
}

/** Cuenta un entreno terminado. Solo en la app de Android, la única que puede abrir la ventana de reseña. */
export function recordWorkoutForReview(): void {
  if (!isNativeAndroid()) return;
  const state = readState();
  writeState({ ...state, workouts: state.workouts + 1 });
}

/** Pide la reseña si ya toca. Se anota antes de pedirla: si Google Play falla, no se insiste en el siguiente entreno. */
export function maybeRequestReview(now: number = Date.now()): void {
  if (!isNativeAndroid()) return;
  const state = readState();
  if (state.workouts < REVIEW_MIN_WORKOUTS) return;
  if (state.askedAt !== null && now - state.askedAt < REVIEW_RETRY_DAYS * DAY_MS) return;
  writeState({ ...state, askedAt: now });
  InAppReview.requestReview().catch(() => {
    /* Sin Play Store, sin conexión o fuera de su límite: no pasa nada. */
  });
}
