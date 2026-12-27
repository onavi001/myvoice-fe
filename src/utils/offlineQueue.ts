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

type Exercise = RoutineData["days"][number]["exercises"][number];

/** Campos editados de un ejercicio (peso, repeticiones…), con los tipos que exige el servidor. */
export type QueuedExerciseUpdate = {
  kind: "exercise";
  routineId: string;
  dayId: string;
  exerciseId: string;
  data: Partial<Exercise>;
};

/** `entry._id` es local ("offline-…"): no se envía al servidor, que asigna el suyo. */
export type QueuedProgress = { kind: "progress"; entry: ProgressData };

export type QueuedOp = QueuedCompletion | QueuedExerciseUpdate | QueuedProgress;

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
const isUpdateOf = (op: QueuedOp, exerciseId: string) => op.kind === "exercise" && op.exerciseId === exerciseId;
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

/** Junta los cambios del mismo ejercicio (lo último manda) y los deja al final, después de lo anterior. */
export function enqueueExerciseUpdate(op: Omit<QueuedExerciseUpdate, "kind">): void {
  const queue = readQueue();
  const previous = queue.find((q) => isUpdateOf(q, op.exerciseId)) as QueuedExerciseUpdate | undefined;
  const data = { ...previous?.data, ...op.data };
  writeQueue([...queue.filter((q) => !isUpdateOf(q, op.exerciseId)), { kind: "exercise", ...op, data }]);
}

/** Lo guardado después con conexión manda sobre esos campos pendientes del mismo ejercicio. */
export function dropQueuedExerciseFields(exerciseId: string, fields: string[]): void {
  const queue = readQueue();
  let changed = false;
  const next = queue.flatMap((q): QueuedOp[] => {
    if (q.kind !== "exercise" || q.exerciseId !== exerciseId) return [q];
    const data = Object.fromEntries(Object.entries(q.data).filter(([key]) => !fields.includes(key)));
    if (Object.keys(data).length === Object.keys(q.data).length) return [q];
    changed = true;
    return Object.keys(data).length > 0 ? [{ ...q, data }] : [];
  });
  if (changed) writeQueue(next);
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
  // Una entrada de progreso ya creada se quita aunque se editara mientras subía (si no, se crearía dos veces). Una
  // marca o un cambio que se modificó entretanto se queda y se vuelve a enviar con lo nuevo.
  const index = queue.findIndex((q) =>
    op.kind === "progress" ? isProgress(q, op.entry._id) : JSON.stringify(q) === JSON.stringify(op)
  );
  if (index === -1) return;
  queue.splice(index, 1);
  writeQueue(queue);
}

export function pendingProgressEntries(): ProgressData[] {
  return readQueue().flatMap((op) => (op.kind === "progress" ? [op.entry] : []));
}

/** Las rutinas del servidor aún no tienen las marcas ni los cambios hechos sin conexión. */
export function applyQueuedExerciseChanges(routines: RoutineData[]): RoutineData[] {
  const changes = new Map<string, Partial<Exercise>>();
  for (const op of readQueue()) {
    if (op.kind === "progress") continue;
    const patch = op.kind === "completion" ? { completed: op.completed } : op.data;
    changes.set(op.exerciseId, { ...changes.get(op.exerciseId), ...patch });
  }
  if (changes.size === 0) return routines;
  return routines.map((routine) => ({
    ...routine,
    days: routine.days.map((day) => ({
      ...day,
      exercises: day.exercises.map((exercise) => {
        const patch = changes.get(String(exercise._id));
        return patch ? { ...exercise, ...patch } : exercise;
      }),
    })),
  }));
}
