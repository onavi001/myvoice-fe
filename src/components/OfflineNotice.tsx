import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "../store";

/** Aviso de conexión. Los entrenos hechos sin red se guardan en el teléfono (store/offlineSlice). */
export default function OfflineNotice() {
  const [isOnline, setIsOnline] = useState<boolean>(() => navigator.onLine);
  const pending = useSelector((state: RootState) => state.offline.pending);

  useEffect(() => {
    const updateStatus = () => setIsOnline(navigator.onLine);

    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);

    return () => {
      window.removeEventListener("online", updateStatus);
      window.removeEventListener("offline", updateStatus);
    };
  }, []);

  if (isOnline && pending === 0) return null;

  const pendingText =
    pending === 1
      ? "1 cambio guardado en el teléfono: se subirá en cuanto haya conexión."
      : `${pending} cambios guardados en el teléfono: se subirán en cuanto haya conexión.`;

  return (
    <div
      role="status"
      className={`text-white text-center py-2 px-3 text-sm ${isOnline ? "bg-[#3A3A3A]" : "bg-red-500"}`}
    >
      {!isOnline && "Sin conexión: puedes seguir marcando ejercicios. "}
      {pending > 0 && pendingText}
    </div>
  );
}
