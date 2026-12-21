export type RoutineAICreateMode = "generate" | "import";

type Props = {
  mode: RoutineAICreateMode;
  onChange: (mode: RoutineAICreateMode) => void;
  /** Mientras la IA trabaja no se cambia de modo: se ocultaría la espera. */
  disabled?: boolean;
};

const TABS: { mode: RoutineAICreateMode; label: string }[] = [
  { mode: "generate", label: "Desde cero" },
  { mode: "import", label: "Desde PDF / TXT" },
];

export default function RoutineAICreateModeTabs({ mode, onChange, disabled = false }: Props) {
  return (
    <div
      className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#222] border border-[#3C3C3C]"
      role="tablist"
      aria-label="Modo de creacion"
    >
      {TABS.map((tab) => (
        <button
          key={tab.mode}
          type="button"
          role="tab"
          aria-selected={mode === tab.mode}
          disabled={disabled && mode !== tab.mode}
          onClick={() => onChange(tab.mode)}
          className={`min-h-12 rounded-lg text-sm font-semibold transition-colors touch-manipulation ${
            mode === tab.mode ? "bg-[#34C759] text-black" : "text-[#E0E0E0] active:bg-[#2D2D2D]"
          } disabled:opacity-50`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
