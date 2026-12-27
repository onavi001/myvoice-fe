import type { ProgressData } from "../models/Progress";
import type { RoutineData } from "../models/Routine";
import type { IUser } from "../models/Users";

/**
 * Lo último que llegó del servidor, para abrir la app sin conexión. Son datos de la cuenta: se borran al cerrar
 * sesión (utils/accountStorage).
 */
export const OFFLINE_USER_KEY = "mv_offline_user";
export const OFFLINE_ROUTINES_KEY = "mv_offline_routines";
export const OFFLINE_PROGRESS_KEY = "mv_offline_progress";
export const OFFLINE_CACHE_KEYS = [OFFLINE_USER_KEY, OFFLINE_ROUTINES_KEY, OFFLINE_PROGRESS_KEY];

/** Bastan para el historial, las rachas y el reto, y no llenan el almacenamiento del navegador. */
const MAX_PROGRESS_ENTRIES = 1000;

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sin espacio: la app funciona igual con conexión; solo no podrá abrirse sin ella.
    localStorage.removeItem(key);
  }
}

/** Solo lo que la app necesita para funcionar sin red: ni el correo ni las notas se guardan en el teléfono. */
export function saveOfflineUser(user: IUser | null): void {
  if (!user) {
    localStorage.removeItem(OFFLINE_USER_KEY);
    return;
  }
  const { _id, username, role, coachId, createdAt } = user;
  write(OFFLINE_USER_KEY, { _id, username, role, coachId, createdAt });
}

/** El correo queda vacío hasta que vuelva la conexión y se verifique la sesión. */
export function readOfflineUser(): IUser | null {
  const stored = read<Omit<IUser, "email">>(OFFLINE_USER_KEY);
  return stored?._id ? { ...stored, email: "" } : null;
}

export const saveRoutinesCache = (routines: RoutineData[]) => write(OFFLINE_ROUTINES_KEY, routines);
export const readRoutinesCache = () => read<RoutineData[]>(OFFLINE_ROUTINES_KEY);

export function saveProgressCache(entries: ProgressData[]): void {
  const recent =
    entries.length <= MAX_PROGRESS_ENTRIES
      ? entries
      : [...entries]
          .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
          .slice(-MAX_PROGRESS_ENTRIES);
  write(OFFLINE_PROGRESS_KEY, recent);
}
export const readProgressCache = () => read<ProgressData[]>(OFFLINE_PROGRESS_KEY);
