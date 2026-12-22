import { ShareIcon } from "@heroicons/react/24/outline";
import Button from "../Button";
import { useShareRoutineLink } from "../../hooks/useShareRoutineLink";

type Props = { routineId: string; routineName: string };

/** "¿Entrenas con alguien?": un enlace para que un amigo vea la rutina y la guarde. */
export default function ShareRoutineCard({ routineId, routineName }: Props) {
  const { status, share } = useShareRoutineLink(routineId, routineName);

  return (
    <section className="mt-6 rounded-xl border border-[#3A3A3A] bg-[#252525] p-4">
      <p className="text-sm font-semibold text-white">¿Entrenas con alguien?</p>
      <p className="mt-1 text-xs text-[#B0B0B0]">
        Pásale tu rutina con un enlace. Solo verá los ejercicios, no tus pesos ni tus notas.
      </p>
      <Button
        variant="outline"
        onClick={() => void share()}
        disabled={status.kind === "busy"}
        className="mt-3 w-full min-h-11 rounded-xl text-sm flex items-center justify-center gap-2"
      >
        <ShareIcon className="h-4 w-4" aria-hidden />
        {status.kind === "busy" ? "Creando enlace…" : "Compartir rutina"}
      </Button>
      {status.kind === "done" && status.result !== "cancelled" && (
        <p role="status" className="mt-2 text-xs text-[#34C759]">
          {status.result === "copied" ? "Enlace copiado. Pégalo en un mensaje." : "¡Listo! Rutina compartida."}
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
