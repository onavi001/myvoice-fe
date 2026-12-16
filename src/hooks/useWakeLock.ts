import { useEffect } from "react";

/**
 * Mantiene la pantalla encendida mientras `active` (modo entrenamiento, temporizador): sin esto el móvil se apaga en
 * mitad de un descanso. El sistema la suelta al salir de la app, así que se vuelve a pedir al volver. Donde no hay
 * soporte o el sistema la rechaza, no hace nada.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      try {
        const next = await navigator.wakeLock.request("screen");
        if (cancelled) {
          void next.release();
          return;
        }
        sentinel = next;
      } catch {
        // Sin permiso (batería baja, pestaña oculta...): la pantalla se comporta como siempre.
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible" && (!sentinel || sentinel.released)) void acquire();
    };

    void acquire();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      void sentinel?.release();
    };
  }, [active]);
}
