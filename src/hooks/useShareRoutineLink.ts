import { useState } from "react";
import { useDispatch } from "react-redux";
import { createRoutineShareLink, removeRoutineShareLink } from "../services/shareApi";
import type { AppDispatch } from "../store";
import { setRoutineShareCode } from "../store/routineSlice";
import { shareableOrigin } from "../utils/publicUrl";
import { shareLink, type ShareLinkResult } from "../utils/shareLink";

export type ShareRoutineStatus =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "done"; result: Exclude<ShareLinkResult, "failed">; url: string }
  | { kind: "error"; message: string; url?: string }
  | { kind: "unsharing" }
  | { kind: "unshared" };

const messageOf = (err: unknown, fallback: string) => (err as { message?: string })?.message || fallback;

/** Crea el enlace público de la rutina y lo abre en el menú de compartir (o lo copia), o lo desactiva. */
export function useShareRoutineLink(routineId: string, routineName: string) {
  const dispatch = useDispatch<AppDispatch>();
  const [status, setStatus] = useState<ShareRoutineStatus>({ kind: "idle" });

  const share = async () => {
    setStatus({ kind: "busy" });
    let url: string;
    try {
      const { shareCode } = await createRoutineShareLink(routineId);
      dispatch(setRoutineShareCode({ routineId, shareCode }));
      url = `${shareableOrigin()}/r/${shareCode}`;
    } catch (err) {
      setStatus({ kind: "error", message: messageOf(err, "No se pudo crear el enlace") });
      return;
    }
    const result = await shareLink(url, `Rutina «${routineName}»`, "Entrena esta rutina conmigo en My Voice Fit:");
    if (result === "failed") {
      setStatus({ kind: "error", message: "No se pudo compartir. Copia el enlace:", url });
    } else {
      setStatus({ kind: "done", result, url });
    }
  };

  const unshare = async () => {
    setStatus({ kind: "unsharing" });
    try {
      await removeRoutineShareLink(routineId);
      dispatch(setRoutineShareCode({ routineId, shareCode: null }));
      setStatus({ kind: "unshared" });
    } catch (err) {
      setStatus({ kind: "error", message: messageOf(err, "No se pudo dejar de compartir") });
    }
  };

  return { status, share, unshare };
}
