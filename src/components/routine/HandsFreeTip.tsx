import { useEffect, useId, useRef } from "react";
import { MicrophoneIcon } from "@heroicons/react/24/outline";
import Button from "../Button";
import { reportHandsFreeEvent } from "../../services/handsFreeStatsApi";

/** Preferencia del dispositivo (no de la cuenta): quien ya conoce el modo manos libres en este teléfono no lo vuelve a ver. */
export const HANDS_FREE_TIP_SEEN_KEY = "mv_hands_free_tip_seen";

export function handsFreeTipSeen(): boolean {
  return localStorage.getItem(HANDS_FREE_TIP_SEEN_KEY) === "1";
}

export function markHandsFreeTipSeen(): void {
  localStorage.setItem(HANDS_FREE_TIP_SEEN_KEY, "1");
}

type Props = {
  onTry: () => void;
  onDismiss: () => void;
};

/** Aviso de una sola vez dentro del entreno: el modo manos libres es un botón que nadie descubre solo. */
export default function HandsFreeTip({ onTry, onDismiss }: Props) {
  const titleId = useId();
  const reported = useRef(false);
  useEffect(() => {
    if (reported.current) return;
    reported.current = true;
    reportHandsFreeEvent({ type: "tipShown" });
  }, []);

  return (
    <section aria-labelledby={titleId} className="mb-3 rounded-xl bg-[#252525] border border-[#34C759]/40 p-3">
      <div className="flex items-start gap-3">
        <span className="shrink-0 rounded-full bg-[#34C759]/15 p-2 text-[#34C759]" aria-hidden="true">
          <MicrophoneIcon className="w-5 h-5" />
        </span>
        <div className="min-w-0">
          <h2 id={titleId} className="text-sm font-semibold text-[#E0E0E0]">
            Nuevo: entrena sin tocar el teléfono
          </h2>
          <p className="mt-1 text-sm text-[#B0B0B0]">
            Activa el micrófono y di «listo» al terminar, «siguiente», «anterior», «repite» o «más tiempo» para alargar
            el descanso.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" onClick={onTry}>
              Probar ahora
            </Button>
            <Button type="button" variant="secondary" onClick={onDismiss}>
              Ahora no
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
