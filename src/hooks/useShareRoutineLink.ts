import { useState } from "react";
import { createRoutineShareLink } from "../services/shareApi";
import { shareableOrigin } from "../utils/publicUrl";
import { shareLink, type ShareLinkResult } from "../utils/shareLink";

export type ShareRoutineStatus =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "done"; result: Exclude<ShareLinkResult, "failed">; url: string }
  | { kind: "error"; message: string; url?: string };

/** Crea el enlace público de la rutina y lo abre en el menú de compartir (o lo copia). */
export function useShareRoutineLink(routineId: string, routineName: string) {
  const [status, setStatus] = useState<ShareRoutineStatus>({ kind: "idle" });

  const share = async () => {
    setStatus({ kind: "busy" });
    let url: string;
    try {
      const { shareCode } = await createRoutineShareLink(routineId);
      url = `${shareableOrigin()}/r/${shareCode}`;
    } catch (err) {
      setStatus({ kind: "error", message: (err as { message?: string })?.message || "No se pudo crear el enlace" });
      return;
    }
    const result = await shareLink(url, `Rutina «${routineName}»`, "Entrena esta rutina conmigo en My Voice Fit:");
    if (result === "failed") {
      setStatus({ kind: "error", message: "No se pudo compartir. Copia el enlace:", url });
    } else {
      setStatus({ kind: "done", result, url });
    }
  };

  return { status, share };
}
