import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { parseHandsFreeCommand, type HandsFreeCommand } from "../utils/handsFreeCommands";
import {
  HandsFreeError,
  ensureMicPermission,
  isHandsFreeSupported,
  listenOnce,
  stopListening,
} from "../utils/handsFreeListener";
import { whenSpeechIdle } from "../utils/voiceCoach";
import { reportHandsFreeEvent, type HandsFreeEndReason } from "../services/handsFreeStatsApi";

/** Fallos pasajeros seguidos antes de rendirse (sin esto, un reconocedor roto quedaría en un bucle sin fin). */
const MAX_TRANSIENT_FAILURES = 5;
/** Pausa entre escuchas: algunos teléfonos devuelven «no oí nada» al instante y el bucle no debe girar en vacío. */
const SILENCE_PAUSE_MS = 250;
const TRANSIENT_PAUSE_MS = 1000;

const PERMISSION_MESSAGE = "Para usar manos libres, permite el micrófono a MyVoice en los ajustes del teléfono.";
const UNAVAILABLE_MESSAGE =
  "Tu teléfono no tiene reconocimiento de voz disponible ahora. Revisa que la app de Google esté instalada y actualizada.";

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type HandsFreeSource = "button" | "tip";

/**
 * Bucle de escucha del modo manos libres: espera a que Happy termine de hablar, escucha una frase y, si es un
 * comando, lo ejecuta. Solo escucha mientras está activado; al desactivarlo o desmontar, para el micrófono.
 * Cada sesión manda al backend cuántas veces se usó cada comando y cuántas frases no entendió (nunca el texto).
 */
export function useHandsFree(onCommand: (command: HandsFreeCommand) => void) {
  const supported = isHandsFreeSupported();
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const onCommandRef = useRef(onCommand);
  const sourceRef = useRef<HandsFreeSource>("button");
  // Antes de pintar: si no, un comando que llega justo después de cambiar de ejercicio usaría el ejercicio anterior.
  useLayoutEffect(() => {
    onCommandRef.current = onCommand;
  }, [onCommand]);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const commands: Partial<Record<HandsFreeCommand, number>> = {};
    let unrecognized = 0;
    let endReason: HandsFreeEndReason | undefined;
    reportHandsFreeEvent({ type: "start", source: sourceRef.current });

    const stop = (message: string, reason: HandsFreeEndReason) => {
      if (cancelled) return;
      endReason = reason;
      setError(message);
      setActive(false);
    };

    void (async () => {
      const permission = await ensureMicPermission();
      if (cancelled) return;
      if (permission !== "granted") {
        if (permission === "denied") stop(PERMISSION_MESSAGE, "permission");
        else stop(UNAVAILABLE_MESSAGE, "unavailable");
        return;
      }
      let failures = 0;
      while (!cancelled) {
        await whenSpeechIdle();
        if (cancelled) return;
        try {
          const matches = await listenOnce();
          if (cancelled) return;
          failures = 0;
          const command = parseHandsFreeCommand(matches);
          if (matches[0]) setHeard(matches[0]);
          if (command) {
            commands[command] = (commands[command] ?? 0) + 1;
            onCommandRef.current(command);
          } else if (matches[0]) {
            unrecognized += 1;
          }
        } catch (err) {
          if (cancelled) return;
          const kind = err instanceof HandsFreeError ? err.kind : "transient";
          if (kind === "permission") return stop(PERMISSION_MESSAGE, "permission");
          if (kind === "unavailable") return stop(UNAVAILABLE_MESSAGE, "unavailable");
          if (kind === "silence") {
            await pause(SILENCE_PAUSE_MS);
            continue;
          }
          failures += 1;
          if (failures >= MAX_TRANSIENT_FAILURES) return stop(UNAVAILABLE_MESSAGE, "unavailable");
          await pause(TRANSIENT_PAUSE_MS);
        }
      }
    })();

    return () => {
      cancelled = true;
      stopListening();
      reportHandsFreeEvent({ type: "end", commands, unrecognized, ...(endReason ? { error: endReason } : {}) });
    };
  }, [active]);

  const toggle = useCallback(() => {
    sourceRef.current = "button";
    setError(null);
    setHeard(null);
    setActive((value) => !value);
  }, []);

  /** Activa desde el aviso de la primera vez (para saber cuántos lo prueban por el aviso). */
  const startFromTip = useCallback(() => {
    sourceRef.current = "tip";
    setError(null);
    setHeard(null);
    setActive(true);
  }, []);

  return { supported, active, error, heard, toggle, startFromTip };
}
