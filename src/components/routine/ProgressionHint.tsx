import { useState } from "react";
import { ArrowTrendingUpIcon } from "@heroicons/react/24/outline";
import type { ProgressionSuggestion, ProgressionTarget } from "../../utils/exerciseHistory";

type Props = {
  suggestion: ProgressionSuggestion;
  /** Valores guardados del ejercicio: si ya coinciden con la meta no se ofrece aplicarla. */
  current: ProgressionTarget;
  /** Sin esta función (rutinas del coach) solo se muestra la sugerencia. */
  onApply?: (target: ProgressionTarget) => Promise<void>;
  className?: string;
};

const sameTarget = (a: ProgressionTarget, b: ProgressionTarget) =>
  a.sets === b.sets && a.reps === b.reps && Math.abs(a.weight - b.weight) < 0.01;

export default function ProgressionHint({ suggestion, current, onApply, className = "" }: Props) {
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { target } = suggestion;
  const canApply = Boolean(onApply && target && !sameTarget(target, current));

  const apply = async () => {
    if (!onApply || !target) return;
    setApplying(true);
    setError(null);
    try {
      await onApply(target);
    } catch (err) {
      const message = (err as { message?: unknown })?.message;
      setError(typeof message === "string" && message ? message : "No se pudo aplicar la meta. Inténtalo de nuevo.");
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className={`rounded-xl border border-[#3C3C3C] bg-[#1A1A1A] p-3 space-y-1 ${className}`}>
      {suggestion.last && <p className="text-xs text-[#888]">{suggestion.last}</p>}
      <p className="text-sm font-semibold text-[#34C759] flex items-center gap-1.5">
        <ArrowTrendingUpIcon className="w-4 h-4 shrink-0" aria-hidden />
        <span>{suggestion.summary}</span>
      </p>
      {suggestion.summary !== suggestion.reason && <p className="text-xs text-[#B0B0B0]">{suggestion.reason}</p>}
      {canApply && (
        <button
          type="button"
          onClick={() => void apply()}
          disabled={applying}
          className="mt-1 min-h-10 px-3 rounded-lg border border-[#34C759]/60 text-[#34C759] text-xs font-semibold touch-manipulation disabled:opacity-60"
        >
          {applying ? "Aplicando…" : "Usar esta meta"}
        </button>
      )}
      {error && (
        <p role="alert" className="text-xs text-[#FF8A80]">
          {error}
        </p>
      )}
    </div>
  );
}
