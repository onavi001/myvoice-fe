import { useEffect, useRef } from "react";
import { TrophyIcon, XMarkIcon } from "@heroicons/react/24/outline";
import HappyCoach from "../mascot/HappyCoach";
import type { PersonalRecordHit } from "../../utils/exerciseHistory";

type Props = {
  record: PersonalRecordHit;
  onDismiss: () => void;
};

const AUTO_DISMISS_MS = 6000;

const TITLES: Record<PersonalRecordHit["kind"], string> = {
  weight: "¡Nuevo récord de peso!",
  reps: "¡Nuevo récord de reps!",
  time: "¡Nuevo récord de tiempo!",
};

/** Aviso breve de récord personal: no bloquea el entreno y se cierra solo. */
export default function PersonalRecordToast({ record, onDismiss }: Props) {
  const onDismissRef = useRef(onDismiss);
  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    const timer = setTimeout(() => onDismissRef.current(), AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [record]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[75] mx-auto max-w-md rounded-2xl border border-[#FFC400]/50 bg-[#1A1A1A] shadow-2xl flex items-center gap-2 pr-1"
    >
      <HappyCoach variant="celebrate" size="sm" illustrationOnly animated={false} />
      <div className="min-w-0 flex-1 py-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#FFC400] flex items-center gap-1">
          <TrophyIcon className="w-4 h-4 shrink-0" aria-hidden />
          {TITLES[record.kind]}
        </p>
        <p className="text-sm font-bold text-[#E0E0E0] truncate">{record.exerciseName}</p>
        <p className="text-sm text-[#34C759] font-semibold tabular-nums">{record.value}</p>
        <p className="text-xs text-[#888] tabular-nums">Antes: {record.previous}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="self-start p-2 rounded-lg text-[#B0B0B0] hover:bg-[#2D2D2D] touch-manipulation"
        aria-label="Cerrar aviso de récord"
      >
        <XMarkIcon className="w-5 h-5" />
      </button>
    </div>
  );
}
