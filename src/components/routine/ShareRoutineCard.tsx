import { useState } from "react";
import { ShareIcon } from "@heroicons/react/24/outline";
import Button from "../Button";
import { useShareRoutineLink } from "../../hooks/useShareRoutineLink";

type Props = { routineId: string; routineName: string; shareCode?: string };

/** "¿Entrenas con alguien?": un enlace para que un amigo vea la rutina y la guarde; se puede desactivar. */
export default function ShareRoutineCard({ routineId, routineName, shareCode }: Props) {
  const { status, share, unshare } = useShareRoutineLink(routineId, routineName);
  const [confirming, setConfirming] = useState(false);
  const working = status.kind === "busy" || status.kind === "unsharing";

  const confirmUnshare = () => {
    setConfirming(false);
    void unshare();
  };

  return (
    <section className="mt-6 rounded-xl border border-[#3A3A3A] bg-[#252525] p-4">
      <p className="text-sm font-semibold text-white">¿Entrenas con alguien?</p>
      <p className="mt-1 text-xs text-[#B0B0B0]">
        Pásale tu rutina con un enlace. Solo verá los ejercicios, no tus pesos ni tus notas.
      </p>
      <Button
        variant="outline"
        onClick={() => void share()}
        disabled={working}
        className="mt-3 w-full min-h-11 rounded-xl text-sm flex items-center justify-center gap-2"
      >
        <ShareIcon className="h-4 w-4" aria-hidden />
        {status.kind === "busy" ? "Creando enlace…" : "Compartir rutina"}
      </Button>
      {shareCode && !confirming && (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          disabled={working}
          className="mt-2 w-full min-h-11 rounded-xl text-xs text-[#B0B0B0] underline underline-offset-2 hover:text-white disabled:opacity-50"
        >
          {status.kind === "unsharing" ? "Desactivando enlace…" : "Dejar de compartir"}
        </button>
      )}
      {shareCode && confirming && (
        <div className="mt-3 rounded-xl border border-[#4A4A4A] bg-[#1E1E1E] p-3">
          <p className="text-xs text-[#E0E0E0]">
            El enlace que enviaste dejará de funcionar. Si vuelves a compartir, se crea uno nuevo.
          </p>
          <div className="mt-2 flex gap-2">
            <Button variant="outlineDanger" onClick={confirmUnshare} className="flex-1 min-h-11 rounded-xl text-xs">
              Sí, dejar de compartir
            </Button>
            <Button
              variant="secondary"
              onClick={() => setConfirming(false)}
              className="flex-1 min-h-11 rounded-xl text-xs"
            >
              Cancelar
            </Button>
          </div>
        </div>
      )}
      {status.kind === "done" && status.result !== "cancelled" && (
        <p role="status" className="mt-2 text-xs text-[#34C759]">
          {status.result === "copied" ? "Enlace copiado. Pégalo en un mensaje." : "¡Listo! Rutina compartida."}
        </p>
      )}
      {status.kind === "unshared" && (
        <p role="status" className="mt-2 text-xs text-[#34C759]">
          Listo: el enlace ya no funciona.
        </p>
      )}
      {status.kind === "error" && (
        <div className="mt-2">
          <p role="alert" className="text-xs text-[#FF8A80]">
            {status.message}
          </p>
          {status.url && <p className="mt-1 break-all select-all text-xs text-[#E0E0E0]">{status.url}</p>}
        </div>
      )}
    </section>
  );
}
