import type { ProgressData } from "../models/Progress";
import type { RoutineData } from "../models/Routine";
import { NETWORK_ERROR_CODE } from "./networkError";

/**
 * Cambios del entreno hechos sin conexión, en orden, a la espera de subirlos (ver store/offlineSlice). Son datos de
 * la cuenta: se borran al cerrar sesión (utils/accountStorage).
 */
export const OFFLINE_QUEUE_KEY = "mv_offline_queue";

const OFFLINE_ID_PREFIX = "offline-";

export type ProgressPayload = Omit<ProgressData, "_id" | "userId">;

export type QueuedCompletion = {
  kind: "completion";
  routineId: string;
  dayId: string;
  exerciseId: string;
  completed: boolean;
};

/** `entry._id` es local ("offline-…"): no se envía al servidor, que asigna el suyo. */
export type QueuedProgress = { kind: "progress"; entry: ProgressData };

export type QueuedOp = QueuedCompletion | QueuedProgress;

export const isOfflineId = (id: string | undefined): boolean => Boolean(id?.startsWith(OFFLINE_ID_PREFIX));

/** Solo cuando la petición no llegó a salir: un 408 o un 5xx pudieron llegar al servidor y no se repiten aquí. */
export const isNetworkError = (error: unknown): boolean =>
  (error as { code?: string } | null)?.code === NETWORK_ERROR_CODE;

export function readQueue(): QueuedOp[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) ?? "[]");
    return Array.isArray(parsed) ? (parsed as QueuedOp[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(queue: QueuedOp[]): void {
  if (queue.length === 0) localStorage.removeItem(OFFLINE_QUEUE_KEY);
  else localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
}

const isCompletionOf = (op: QueuedOp, exerciseId: string) => op.kind === "completion" && op.exerciseId === exerciseId;
const isProgress = (op: QueuedOp, id: string) => op.kind === "progress" && op.entry._id === id;

/** Solo cuenta la última marca de cada ejercicio; va al final para respetar el orden con el progreso. */
export function enqueueCompletion(op: Omit<QueuedCompletion, "kind">): void {
  writeQueue([...readQueue().filter((q) => !isCompletionOf(q, op.exerciseId)), { kind: "completion", ...op }]);
}

/** Lo cambiado después con conexión manda sobre una marca pendiente del mismo ejercicio. */
export function dropQueuedCompletion(exerciseId: string): void {
  const queue = readQueue();
  const next = queue.filter((q) => !isCompletionOf(q, exerciseId));
  if (next.length !== queue.length) writeQueue(next);
}

function newOfflineId(): string {
  const random = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${OFFLINE_ID_PREFIX}${random}`;
}

/** Devuelve la entrada con su id local, lista para mostrarla en el historial. */
export function enqueueProgress(payload: ProgressPayload): ProgressData {
  const date = payload.date instanceof Date ? payload.date.toISOString() : new Date(payload.date).toISOString();
  const entry: ProgressData = { ...payload, date, _id: newOfflineId(), userId: "" };
  writeQueue([...readQueue(), { kind: "progress", entry }]);
  return entry;
}

export function updateQueuedProgress(id: string, patch: Partial<ProgressData>): ProgressData | null {
  let updated: ProgressData | null = null;
  const queue = readQueue().map((op) => {
    if (!isProgress(op, id) || op.kind !== "progress") return op;
    updated = { ...op.entry, ...patch, _id: id, userId: "" };
    return { ...op, entry: updated };
  });
  writeQueue(queue);
  return updated;
}

export function removeQueuedProgress(id: string): void {
  writeQueue(readQueue().filter((op) => !isProgress(op, id)));
}

export function removeAllQueuedProgress(): void {
  writeQueue(readQueue().filter((op) => op.kind !== "progress"));
}

/** Quita una operación ya subida o descartada (la primera igual a `op`). */
export function removeQueuedOp(op: QueuedOp): void {
  const queue = readQueue();
  const index = queue.findIndex((q) =>
    op.kind === "completion"
      ? isCompletionOf(q, op.exerciseId) && q.kind === "completion" && q.completed === op.completed
      : isProgress(q, op.entry._id)
  );
  if (index === -1) return;
  queue.splice(index, 1);
  writeQueue(queue);
}

export function pendingProgressEntries(): ProgressData[] {
  return readQueue().flatMap((op) => (op.kind === "progress" ? [op.entry] : []));
}

/** Las rutinas del servidor aún no tienen las marcas hechas sin conexión. */
export function applyQueuedCompletions(routines: RoutineData[]): RoutineData[] {
  const marks = new Map<string, boolean>();
  for (const op of readQueue()) if (op.kind === "completion") marks.set(op.exerciseId, op.completed);
  if (marks.size === 0) return routines;
  return routines.map((routine) => ({
    ...routine,
    days: routine.days.map((day) => ({
      ...day,
      exercises: day.exercises.map((exercise) => {
        const mark = marks.get(String(exercise._id));
        return mark === undefined ? exercise : { ...exercise, completed: mark };
      }),
    })),
  }));
}
