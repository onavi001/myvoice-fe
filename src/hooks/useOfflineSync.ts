import { useEffect, useRef } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import type { AppDispatch, RootState } from "../store";
import { refreshOfflinePending, syncOfflineQueue } from "../store/offlineSlice";
import { fetchProgress } from "../store/progressSlice";
import { fetchRoutines } from "../store/routineSlice";

/** Mientras queden cambios o datos viejos, se reintenta cada tanto: con mala señal `online` no siempre llega. */
const RETRY_MS = 60_000;

/**
 * Sube lo guardado sin conexión y, si la app se abrió con las rutinas o el progreso guardados en el teléfono, los
 * vuelve a pedir. Lo hace al entrar, al volver la red, al volver a la app y cada minuto mientras haga falta. Solo con
 * sesión iniciada: todo es de la cuenta.
 */
export function useOfflineSync() {
  const dispatch = useDispatch<AppDispatch>();
  const store = useStore<RootState>();
  const token = useSelector((state: RootState) => state.user.token);
  const pending = useSelector((state: RootState) => state.offline.pending);
  const stale = useSelector((state: RootState) => state.offline.stale.routines || state.offline.stale.progress);
  const syncRef = useRef<() => Promise<void>>(async () => {});

  syncRef.current = async () => {
    // Primero se sube lo pendiente, para que lo que se vuelva a pedir ya lo tenga.
    await dispatch(syncOfflineQueue());
    const { stale: now } = store.getState().offline;
    if (now.routines) void dispatch(fetchRoutines({ force: true, silent: true }));
    if (now.progress) void dispatch(fetchProgress({ force: true, silent: true }));
  };

  useEffect(() => {
    if (!token) return;
    dispatch(refreshOfflinePending());
    const sync = () => void syncRef.current();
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
    if (!token || (pending === 0 && !stale)) return;
    const timer = window.setInterval(() => void syncRef.current(), RETRY_MS);
    return () => window.clearInterval(timer);
  }, [token, pending, stale]);
}
