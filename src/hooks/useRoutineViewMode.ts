import { useCallback, useState } from "react";

export type RoutineViewMode = "simple" | "full";

/** Preferencia del dispositivo (no datos de la cuenta): se mantiene al cerrar sesión, como los recordatorios. */
export const ROUTINE_VIEW_STORAGE_KEY = "routineViewMode";

function readMode(): RoutineViewMode {
  try {
    return localStorage.getItem(ROUTINE_VIEW_STORAGE_KEY) === "full" ? "full" : "simple";
  } catch {
    return "simple";
  }
}

/**
 * Vista de "Mi rutina". La simple, por defecto, deja solo lo que se usa al entrenar (qué toca, peso y notas) para
 * no abrumar a quien empieza; la completa muestra todo (videos, progreso, exportar, editar series…).
 */
export function useRoutineViewMode() {
  const [mode, setModeState] = useState<RoutineViewMode>(readMode);

  const setMode = useCallback((next: RoutineViewMode) => {
    setModeState(next);
    try {
      localStorage.setItem(ROUTINE_VIEW_STORAGE_KEY, next);
    } catch {
      // Sin almacenamiento (modo privado): la vista vale para esta visita.
    }
  }, []);

  return { mode, setMode, simple: mode === "simple" };
}
