import type { RoutineViewMode } from "../../hooks/useRoutineViewMode";

const OPTIONS: { mode: RoutineViewMode; label: string }[] = [
  { mode: "simple", label: "Simple" },
  { mode: "full", label: "Completa" },
];

type Props = {
  mode: RoutineViewMode;
  onChange: (mode: RoutineViewMode) => void;
};

/** Cambia entre la vista simple (qué toca, peso y notas) y la completa (todo). */
export default function RoutineViewToggle({ mode, onChange }: Props) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <p className="text-xs text-[#888]">
        {mode === "simple" ? "Solo lo necesario para entrenar." : "Todos los datos y opciones."}
      </p>
      <div
        role="group"
        aria-label="Vista de la rutina"
        className="flex shrink-0 rounded-full bg-[#2D2D2D] p-0.5 border border-[#3C3C3C]"
      >
        {OPTIONS.map((option) => (
          <button
            key={option.mode}
            type="button"
            aria-pressed={mode === option.mode}
            onClick={() => onChange(option.mode)}
            className={`min-h-9 px-3 rounded-full text-xs font-semibold transition-colors touch-manipulation ${
              mode === option.mode ? "bg-white text-black" : "text-[#B0B0B0] hover:text-white"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
