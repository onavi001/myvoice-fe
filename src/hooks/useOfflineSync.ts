import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../store";
import { refreshOfflinePending, syncOfflineQueue } from "../store/offlineSlice";

/** Mientras queden cambios, se reintenta cada tanto: con mala señal `online` no siempre llega. */
const RETRY_MS = 60_000;

/**
 * Sube lo guardado sin conexión al entrar, al volver la red, al volver a la app y, si queda algo pendiente, cada
 * minuto. Solo con sesión iniciada: la cola es de la cuenta.
 */
export function useOfflineSync() {
  const dispatch = useDispatch<AppDispatch>();
  const token = useSelector((state: RootState) => state.user.token);
  const pending = useSelector((state: RootState) => state.offline.pending);

  useEffect(() => {
    if (!token) return;
    dispatch(refreshOfflinePending());
    const sync = () => void dispatch(syncOfflineQueue());
    const onVisible = () => {
      if (document.visibilityState === "visible") sync();
    };
    sync();
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [dispatch, token]);

  useEffect(() => {
    if (!token || pending === 0) return;
    const timer = window.setInterval(() => void dispatch(syncOfflineQueue()), RETRY_MS);
    return () => window.clearInterval(timer);
  }, [dispatch, token, pending]);
}
