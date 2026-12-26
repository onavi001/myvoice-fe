import { PlayIcon } from "@heroicons/react/24/outline";
import HappyCoach from "../mascot/HappyCoach";
import { RoutineData } from "../../models/Routine";
import { calculateDayProgress } from "../../utils/calculateProgress";
import { SESSION_COMPLETE_THRESHOLD } from "../../utils/planStreak";
import { resolveSuggestedDay } from "../../utils/todayWorkout";
import Button from "../Button";

type Props = {
  routine: RoutineData;
  /** Día que se está viendo: si ya es el que toca, no hace falta ofrecer ir a él. */
  selectedDayId?: string;
  onSelectSuggestedDay: (day: RoutineData["days"][number]) => void;
  onStartWorkout: () => void;
};

/** «Hoy te toca»: compacto, para que los ejercicios del día se vean sin bajar. */
export default function TodayWorkoutBanner({ routine, selectedDayId, onSelectSuggestedDay, onStartWorkout }: Props) {
  const suggested = resolveSuggestedDay(routine);
  if (!suggested) return null;

  const done = calculateDayProgress(suggested) >= SESSION_COMPLETE_THRESHOLD;
  const count = suggested.exercises.length;
  const viewingSuggested = selectedDayId === suggested._id.toString();

  return (
    <section aria-label="Entreno de hoy" className="mb-3 rounded-xl border border-[#34C759]/40 bg-[#1a2e1f] p-3">
      <div className="flex items-center gap-3">
        <div className="-my-2 shrink-0 scale-75 origin-left w-[54px]">
          <HappyCoach variant="encourage" size="sm" animated={false} illustrationOnly />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#34C759]">{done ? "Ya entrenaste este día" : "Hoy te toca"}</p>
          <p className="truncate text-base font-semibold text-white">{suggested.dayName}</p>
          <p className="text-xs text-[#AAA]">
            {done ? "Elige otro día o descansa." : `${count} ${count === 1 ? "ejercicio" : "ejercicios"}`}
          </p>
        </div>
        {!viewingSuggested && (
          <button
            type="button"
            onClick={() => onSelectSuggestedDay(suggested)}
            className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-[#9ED7A7] underline-offset-2 hover:underline touch-manipulation"
          >
            Ver {suggested.dayName}
          </button>
        )}
      </div>
      {!done && (
        <Button
          onClick={() => {
            onSelectSuggestedDay(suggested);
            onStartWorkout();
          }}
          className="mt-3 w-full min-h-12 rounded-xl flex items-center justify-center gap-2 font-semibold"
        >
          <PlayIcon className="w-5 h-5" aria-hidden />
          Empezar entrenamiento
        </Button>
      )}
    </section>
  );
}
